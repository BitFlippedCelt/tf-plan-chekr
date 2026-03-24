import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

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
  const whichProvided = options.which !== undefined;

  // --cli flag takes priority
  if (options.cliFlag) {
    if (whichProvided && !which(options.cliFlag)) {
      throw new Error(`CLI '${options.cliFlag}' not found on PATH`);
    }
    return options.cliFlag;
  }

  // Config file cli
  if (options.configCli) {
    if (whichProvided && !which(options.configCli)) {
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
