#!/usr/bin/env node
import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import open from 'open';
import { buildTree } from './parser';
import { generateHTML } from './template';

async function cleanupTempFiles() {
  try {
    const tempDir = os.tmpdir();
    const files = fs.readdirSync(tempDir);
    const now = Date.now();
    for (const file of files) {
      if (file.startsWith('tf-plan-viewer-') && file.endsWith('.html')) {
        const filePath = path.join(tempDir, file);
        const stats = fs.statSync(filePath);
        // Delete files older than 1 minute to ensure we don't kill a just-opened session
        if (now - stats.mtimeMs > 60000) {
          fs.unlinkSync(filePath);
        }
      }
    }
  } catch (err) {
    // Ignore cleanup errors
  }
}

async function run() {
  const program = new Command();

  program
    .name('tf-plan-viewer')
    .description('An OpenTofu/Terraform plan visualizer')
    .version('0.1.0')
    .argument('[plan_file]', 'The OpenTofu/Terraform plan.json file to visualize', '-')
    .action(async (plan_file) => {
      await cleanupTempFiles();

      let inputData = '';

      if (plan_file === '-') {
        process.stdin.setEncoding('utf8');
        for await (const chunk of process.stdin) {
          inputData += chunk;
        }
      } else {
        try {
          inputData = fs.readFileSync(path.resolve(process.cwd(), plan_file), 'utf8');
        } catch (err: any) {
          throw new Error(`Error reading ${plan_file}: ${err.message}`);
        }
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

      if (!planJson.resource_changes) {
        throw new Error('Error: Input JSON does not contain resource_changes');
      }

      const rootNode = buildTree(planJson.resource_changes);
      const html = generateHTML(rootNode);

      const tmpPath = path.join(os.tmpdir(), `tf-plan-viewer-${Math.random().toString(36).substring(2, 10)}.html`);

      try {
        fs.writeFileSync(tmpPath, html);
      } catch (err: any) {
        throw new Error(`Error writing temporary file: ${err.message}`);
      }

      console.log(`Generated HTML: ${tmpPath}`);
      await open(tmpPath);
    });

  try {
    await program.parseAsync(process.argv);
  } catch (err: any) {
    console.error(err.message);
    process.exit(1);
  }
}

run();
