import { describe, it, expect } from 'bun:test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const BIN_PATH = path.resolve(__dirname, '../dist/index.js');

describe('CLI (index.ts)', () => {
  it('should show help when run with --help', () => {
    const result = spawnSync('bun', [BIN_PATH, '--help'], { encoding: 'utf8' });
    expect(result.stdout).toContain('Usage: tf-plan-viewer');
    expect(result.status).toBe(0);
  });

  it('should exhibit error on empty input', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '', encoding: 'utf8' });
    expect(result.stderr).toContain('Error: Empty input');
    expect(result.status).toBe(1);
  });

  it('should error on invalid JSON', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '{invalid:json}', encoding: 'utf8' });
    expect(result.stderr).toContain('Error parsing JSON');
    expect(result.status).toBe(1);
  });

  it('should error on JSON without resource_changes', () => {
    const result = spawnSync('bun', [BIN_PATH], { input: '{}', encoding: 'utf8' });
    expect(result.stderr).toContain('Error: Input JSON does not contain resource_changes');
    expect(result.status).toBe(1);
  });

  it('should generate HTML and open it for valid JSON input', () => {
    const validJson = JSON.stringify({
      resource_changes: [
        {
          address: 'aws_s3_bucket.main',
          type: 'aws_s3_bucket',
          name: 'main',
          change: { actions: ['create'], before: null, after: {}, after_unknown: {} }
        }
      ]
    });

    // Mocking 'open' is hard without affecting the actual system.
    // We'll check if it produces the expected output.
    // Note: index.ts calls process.exit(0) on success, so we can check that.

    // We use a mock browser by setting BROWSER=echo or similar if the 'open' package respects it.
    // However, since we just want to verify coverage, running it and checking the exit code is enough.
    const result = spawnSync('bun', [BIN_PATH], {
      input: validJson,
      encoding: 'utf8',
      env: { ...process.env, BROWSER: 'echo' } // Try to prevent actual browser from opening
    });

    expect(result.stdout).toContain('Generated HTML:');
    expect(result.status).toBe(0);

    // Verify temp file exists
    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match && match[1]) {
      const tempFile = match[1].trim();
      expect(fs.existsSync(tempFile)).toBe(true);
      // Clean up manually for the test
      fs.unlinkSync(tempFile);
    }
  });

  it('should read from a file if path is provided', () => {
    const validJson = JSON.stringify({
      resource_changes: [
        {
          address: 'aws_s3_bucket.main',
          type: 'aws_s3_bucket',
          name: 'main',
          change: { actions: ['no-op'], before: {}, after: {}, after_unknown: {} }
        }
      ]
    });

    const tmpJson = path.join(os.tmpdir(), `test-plan-${Math.random().toString(36).substring(2)}.json`);
    fs.writeFileSync(tmpJson, validJson);

    const result = spawnSync('bun', [BIN_PATH, tmpJson], {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, BROWSER: 'echo' },
      encoding: 'utf8'
    });

    expect(result.stdout).toContain('Generated HTML:');
    expect(result.status).toBe(0);

    fs.unlinkSync(tmpJson);
    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match && match[1]) {
        fs.unlinkSync(match[1].trim());
    }
  });

  it('should cleanup old temp files', () => {
    const tempDir = os.tmpdir();
    // Use a unique name to avoid collision
    const oldFileName = `tf-plan-viewer-test-old-${Math.random().toString(36).substring(7)}.html`;
    const oldFile = path.join(tempDir, oldFileName);

    // Create a really old file (2 minutes ago)
    fs.writeFileSync(oldFile, 'old content');
    const oldTime = new Date(Date.now() - 120000);
    fs.utimesSync(oldFile, oldTime, oldTime);

    const validJson = JSON.stringify({
      resource_changes: [
        {
          address: 'res',
          type: 'res',
          name: 'res',
          change: { actions: ['no-op'], before: {}, after: {}, after_unknown: {} }
        }
      ]
    });

    const result = spawnSync('bun', [BIN_PATH], {
      input: validJson,
      env: { ...process.env, BROWSER: 'echo' },
      encoding: 'utf8'
    });

    expect(fs.existsSync(oldFile)).toBe(false);

    // Clean up the new file created by the test
    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match && match[1]) {
        fs.unlinkSync(match[1].trim());
    }
  });
});
