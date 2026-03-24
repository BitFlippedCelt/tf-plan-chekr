#!/usr/bin/env node
import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import open from 'open';
import { buildTree } from './parser';
import { generateHTML } from './template';
import { loadConfig } from './config';
import { detectCli, runPlanWorkflow, SubprocessError } from './runner';

function cleanupTempFiles() {
  try {
    const tempDir = os.tmpdir();
    const files = fs.readdirSync(tempDir);
    const now = Date.now();
    for (const file of files) {
      // Match both old and new prefixes for transition period
      if ((file.startsWith('tf-plan-checkr-') || file.startsWith('tf-plan-viewer-')) && file.endsWith('.html')) {
        const filePath = path.join(tempDir, file);
        const stats = fs.statSync(filePath);
        if (now - stats.mtimeMs > 60000) {
          fs.unlinkSync(filePath);
        }
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function viewPlanJson(planJson: any) {
  if (!planJson.resource_changes) {
    throw new Error('Error: Input JSON does not contain resource_changes');
  }

  const rootNode = buildTree(planJson.resource_changes);
  const html = generateHTML(rootNode);
  const tmpPath = path.join(os.tmpdir(), `tf-plan-checkr-${Math.random().toString(36).substring(2, 10)}.html`);

  fs.writeFileSync(tmpPath, html);
  console.log(`Generated HTML: ${tmpPath}`);
  if (process.env.BROWSER !== 'none' && !process.env.CI) {
    try {
      await open(tmpPath);
    } catch {
      // Non-fatal: browser may not be available (headless, SSH)
    }
  }
}

async function run() {
  const program = new Command();

  program
    .name('tf-plan-checkr')
    .description('An OpenTofu/Terraform plan visualizer')
    .version(require('../package.json').version)
    .enablePositionalOptions();

  const viewCmd = new Command('view')
    .description('Visualize an OpenTofu/Terraform plan')
    .argument('[plan_file]', 'Path to a plan JSON file (omit to run full workflow)')
    .option('--cli <name>', 'Override CLI binary (tofu or terraform)')
    .option('--keep', 'Keep plan.out in current directory after viewing', false)
    .passThroughOptions()
    .action(async (planFile, options, command) => {
      cleanupTempFiles();

      // Everything after -- in process.argv is passed through to the plan command
      const dashDashIndex = process.argv.indexOf('--');
      const planArgs = dashDashIndex !== -1 ? process.argv.slice(dashDashIndex + 1) : [];

      // Mode 1: File argument provided
      if (planFile) {
        let inputData: string;
        try {
          inputData = fs.readFileSync(path.resolve(process.cwd(), planFile), 'utf8');
        } catch (err: any) {
          throw new Error(`Error reading ${planFile}: ${err.message}`);
        }
        let planJson;
        try {
          planJson = JSON.parse(inputData);
        } catch (err: any) {
          throw new Error(`Error parsing JSON: ${err.message}`);
        }
        await viewPlanJson(planJson);
        return;
      }

      // Mode 2: Piped stdin
      if (!process.stdin.isTTY) {
        let inputData = '';
        process.stdin.setEncoding('utf8');
        for await (const chunk of process.stdin) {
          inputData += chunk;
        }
        if (!inputData.trim()) {
          throw new Error('Error: Empty input');
        }
        let planJson;
        try {
          planJson = JSON.parse(inputData);
        } catch (err: any) {
          throw new Error(`Error parsing JSON: ${err.message}`);
        }
        await viewPlanJson(planJson);
        return;
      }

      // Mode 3: Full workflow
      const config = loadConfig();
      const cli = detectCli({
        cliFlag: options.cli,
        configCli: config.cli,
      });

      console.log(`Using ${cli} to generate plan...`);
      const planJson = runPlanWorkflow({
        cli,
        cwd: process.cwd(),
        planArgs,
        keep: options.keep,
      });

      await viewPlanJson(planJson);
    });

  program.addCommand(viewCmd, { isDefault: true });

  try {
    await program.parseAsync(process.argv);
  } catch (err: any) {
    console.error(err.message);
    process.exit(err instanceof SubprocessError ? err.exitCode : 1);
  }
}

run();
