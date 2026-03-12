#!/usr/bin/env node
import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import open from 'open';
import { buildTree } from './parser';
import { generateHTML } from './template';

const program = new Command();

program
  .name('tf-plan-viewer')
  .description('A Terraform plan visualizer')
  .version('0.1.0')
  .argument('[plan_file]', 'The Terraform plan.json file to visualize', '-')
  .action(async (plan_file) => {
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
        console.error(`Error reading ${plan_file}: ${err.message}`);
        process.exit(1);
      }
    }

    if (!inputData.trim()) {
      console.error('Error: Empty input');
      process.exit(1);
    }

    let planJson;
    try {
      planJson = JSON.parse(inputData);
    } catch (err: any) {
      console.error(`Error parsing JSON: ${err.message}`);
      process.exit(1);
    }

    if (!planJson.resource_changes) {
      console.error('Error: Input JSON does not contain resource_changes');
      process.exit(1);
    }

    const rootNode = buildTree(planJson.resource_changes);
    const html = generateHTML(rootNode);

    const tmpPath = path.join(os.tmpdir(), `tf-plan-viewer-${Math.random().toString(36).substring(2, 10)}.html`);

    try {
      fs.writeFileSync(tmpPath, html);
    } catch (err: any) {
      console.error(`Error writing temporary file: ${err.message}`);
      process.exit(1);
    }

    console.log(`Generated HTML: ${tmpPath}`);
    await open(tmpPath);
    process.exit(0);
  });

program.parse(process.argv);
