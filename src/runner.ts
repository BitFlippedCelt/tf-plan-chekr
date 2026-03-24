import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ResourceChange } from './types';

type WhichFn = (cmd: string) => string | null;

function defaultWhich(cmd: string): string | null {
  const result = spawnSync('which', [cmd], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

export interface DetectCliOptions {
  cliFlag?: string;
  configCli?: string;
  which?: WhichFn;
}

export function detectCli(options: DetectCliOptions): string {
  const which = options.which ?? defaultWhich;

  // --cli flag takes priority
  if (options.cliFlag) {
    if (!which(options.cliFlag)) {
      throw new Error(`CLI '${options.cliFlag}' not found on PATH`);
    }
    return options.cliFlag;
  }

  // Config file cli
  if (options.configCli) {
    if (!which(options.configCli)) {
      throw new Error(`CLI '${options.configCli}' (from config) not found on PATH`);
    }
    return options.configCli;
  }

  // Auto-detect: prefer tofu
  if (which('tofu')) return 'tofu';
  if (which('terraform')) return 'terraform';

  throw new Error(
    'No OpenTofu or Terraform CLI found. Install tofu or terraform, or set cli in ~/.tf-plan-checkr.json'
  );
}

export interface RunPlanWorkflowOptions {
  cli: string;
  cwd: string;
  planArgs: string[];
  keep?: boolean;
}

export interface PlanJson {
  resource_changes: ResourceChange[];
  [key: string]: unknown;
}

export class SubprocessError extends Error {
  constructor(message: string, public exitCode: number) {
    super(message);
    this.name = 'SubprocessError';
  }
}

const TEMP_PLAN_FILE = '.tf-plan-checkr-plan.out';

export function runPlanWorkflow(options: RunPlanWorkflowOptions): PlanJson {
  const { cli, cwd, planArgs, keep = false } = options;
  const tempPlanPath = path.join(cwd, TEMP_PLAN_FILE);

  const cleanup = () => {
    try { fs.unlinkSync(tempPlanPath); } catch {}
  };
  const signalHandler = (signal: string) => {
    cleanup();
    process.exit(signal === 'SIGINT' ? 130 : 143);
  };
  process.on('SIGINT', signalHandler);
  process.on('SIGTERM', signalHandler);

  try {
    const planResult = spawnSync(cli, ['plan', '-out', tempPlanPath, ...planArgs], {
      cwd,
      stdio: ['inherit', 'inherit', 'inherit'],
    });

    if (planResult.status !== 0) {
      cleanup();
      throw new SubprocessError(`plan command failed with exit code ${planResult.status}`, planResult.status ?? 1);
    }

    const showResult = spawnSync(cli, ['show', '-json', tempPlanPath], {
      cwd,
      stdio: ['inherit', 'pipe', 'inherit'],
      encoding: 'utf8',
    });

    if (showResult.status !== 0) {
      cleanup();
      throw new SubprocessError(`show command failed with exit code ${showResult.status}`, showResult.status ?? 1);
    }

    let planJson: PlanJson;
    try {
      planJson = JSON.parse(showResult.stdout);
    } catch (err: any) {
      cleanup();
      throw new Error(`Error parsing JSON from show output: ${err.message}`);
    }

    if (keep) {
      fs.renameSync(tempPlanPath, path.join(cwd, 'plan.out'));
    } else {
      cleanup();
    }

    return planJson;
  } finally {
    process.removeListener('SIGINT', signalHandler);
    process.removeListener('SIGTERM', signalHandler);
  }
}
