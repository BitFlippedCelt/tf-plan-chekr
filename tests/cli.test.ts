import { describe, it, expect } from 'bun:test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const BIN_PATH = path.resolve(__dirname, '../dist/index.js');

// Helper: valid plan JSON for reuse
const VALID_PLAN_JSON = JSON.stringify({
  resource_changes: [
    {
      address: 'aws_s3_bucket.main',
      type: 'aws_s3_bucket',
      name: 'main',
      change: { actions: ['create'], before: null, after: {}, after_unknown: {} }
    }
  ]
});

describe('CLI (index.ts)', () => {
  it('should show help with updated binary name', () => {
    const result = spawnSync('bun', [BIN_PATH, '--help'], { encoding: 'utf8' });
    expect(result.stdout).toContain('Usage: tf-plan-checkr');
    expect(result.status).toBe(0);
  });

  it('should show view subcommand help', () => {
    const result = spawnSync('bun', [BIN_PATH, 'view', '--help'], { encoding: 'utf8' });
    expect(result.stdout).toContain('plan_file');
    expect(result.stdout).toContain('--cli');
    expect(result.stdout).toContain('--keep');
    expect(result.status).toBe(0);
  });

  // Stdin tests: spawnSync with input: makes isTTY false in child,
  // so these route to stdin mode (Mode 2) as expected.

  it('should error on empty stdin input', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '', encoding: 'utf8' });
    expect(result.stderr).toContain('Error: Empty input');
    expect(result.status).toBe(1);
  });

  it('should error on invalid JSON from stdin', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '{invalid:json}', encoding: 'utf8' });
    expect(result.stderr).toContain('Error parsing JSON');
    expect(result.status).toBe(1);
  });

  it('should error on JSON without resource_changes from stdin', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '{}', encoding: 'utf8' });
    expect(result.stderr).toContain('Error: Input JSON does not contain resource_changes');
    expect(result.status).toBe(1);
  });

  it('should generate HTML from stdin pipe', () => {
    const result = spawnSync('bun', [BIN_PATH], {
      input: VALID_PLAN_JSON,
      encoding: 'utf8',
      env: { ...process.env, BROWSER: 'none', CI: 'true' }
    });

    expect(result.stdout).toContain('Generated HTML:');
    expect(result.status).toBe(0);

    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match?.[1]) {
      const tempFile = match[1].trim();
      expect(fs.existsSync(tempFile)).toBe(true);
      fs.unlinkSync(tempFile);
    }
  });

  it('should read from a file argument', () => {
    const tmpJson = path.join(os.tmpdir(), `test-plan-${Math.random().toString(36).substring(2)}.json`);
    fs.writeFileSync(tmpJson, VALID_PLAN_JSON);

    const result = spawnSync('bun', [BIN_PATH, 'view', tmpJson], {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, BROWSER: 'none', CI: 'true' },
      encoding: 'utf8'
    });

    expect(result.stdout).toContain('Generated HTML:');
    expect(result.status).toBe(0);

    fs.unlinkSync(tmpJson);
    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match?.[1]) fs.unlinkSync(match[1].trim());
  });

  it('should cleanup old temp files with both prefixes', () => {
    const tempDir = os.tmpdir();
    const rand = Math.random().toString(36).substring(7);
    const oldNew = path.join(tempDir, `tf-plan-checkr-test-${rand}.html`);
    const oldLegacy = path.join(tempDir, `tf-plan-viewer-test-${rand}.html`);

    // Create old files (2 minutes ago)
    for (const f of [oldNew, oldLegacy]) {
      fs.writeFileSync(f, 'old');
      const oldTime = new Date(Date.now() - 120000);
      fs.utimesSync(f, oldTime, oldTime);
    }

    const result = spawnSync('bun', [BIN_PATH], {
      input: VALID_PLAN_JSON,
      env: { ...process.env, BROWSER: 'none', CI: 'true' },
      encoding: 'utf8'
    });

    expect(fs.existsSync(oldNew)).toBe(false);
    expect(fs.existsSync(oldLegacy)).toBe(false);

    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match?.[1]) fs.unlinkSync(match[1].trim());
  });
});
