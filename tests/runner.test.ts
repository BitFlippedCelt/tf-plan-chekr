import { beforeEach, afterEach, describe, it, expect } from 'bun:test';
import { detectCli, runPlanWorkflow } from '../src/runner';
import * as os from 'node:os';
import * as fs from 'node:fs';
import * as path from 'node:path';

describe('detectCli', () => {
  const alwaysFound: (cmd: string) => string | null = (cmd) => `/usr/bin/${cmd}`;

  it('should return --cli flag value when provided', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: undefined, which: alwaysFound });
    expect(result).toBe('terraform');
  });

  it('should return config cli when no flag provided', () => {
    const result = detectCli({ cliFlag: undefined, configCli: 'tofu', which: alwaysFound });
    expect(result).toBe('tofu');
  });

  it('should prefer --cli flag over config', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: 'tofu', which: alwaysFound });
    expect(result).toBe('terraform');
  });

  it('should auto-detect tofu on PATH when no flag or config', () => {
    const result = detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: (cmd: string) => cmd === 'tofu' ? '/usr/bin/tofu' : null,
    });
    expect(result).toBe('tofu');
  });

  it('should fall back to terraform if tofu not on PATH', () => {
    const result = detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: (cmd: string) => cmd === 'terraform' ? '/usr/bin/terraform' : null,
    });
    expect(result).toBe('terraform');
  });

  it('should throw if nothing found', () => {
    expect(() => detectCli({
      cliFlag: undefined,
      configCli: undefined,
      which: () => null,
    })).toThrow('No OpenTofu or Terraform CLI found');
  });

  it('should validate config cli value exists on PATH', () => {
    expect(() => detectCli({
      cliFlag: undefined,
      configCli: 'nonexistent-binary',
      which: () => null,
    })).toThrow('nonexistent-binary');
  });

  it('should validate --cli flag value exists on PATH', () => {
    expect(() => detectCli({
      cliFlag: 'bad-binary',
      configCli: undefined,
      which: () => null,
    })).toThrow('bad-binary');
  });
});

describe('runPlanWorkflow', () => {
  const testDir = path.join(os.tmpdir(), `tf-plan-checkr-runner-${Math.random().toString(36).substring(2, 8)}`);

  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('should throw if plan command fails', () => {
    expect(() => runPlanWorkflow({
      cli: 'false',
      cwd: testDir,
      planArgs: [],
    })).toThrow('plan command failed');
  });

  it('should clean up temp plan file on plan failure', () => {
    try {
      runPlanWorkflow({ cli: 'false', cwd: testDir, planArgs: [] });
    } catch {}
    const tempFile = path.join(testDir, '.tf-plan-checkr-plan.out');
    expect(fs.existsSync(tempFile)).toBe(false);
  });

  it('should produce JSON output when using a mock CLI script', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    // $3 is always the temp file path: cli plan -out <tmpfile> [...planArgs]
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then
  touch "$3"
  exit 0
elif [ "$1" = "show" ]; then
  echo '{"resource_changes":[{"address":"res.a","type":"res","name":"a","change":{"actions":["create"],"before":null,"after":{},"after_unknown":{}}}]}'
  exit 0
fi
`, { mode: 0o755 });

    const result = runPlanWorkflow({
      cli: mockCli,
      cwd: testDir,
      planArgs: [],
    });
    expect(result.resource_changes).toBeDefined();
    expect(result.resource_changes.length).toBe(1);
  });

  it('should clean up temp file after successful run', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then touch "$3"; exit 0
elif [ "$1" = "show" ]; then echo '{"resource_changes":[]}'; exit 0; fi
`, { mode: 0o755 });

    runPlanWorkflow({ cli: mockCli, cwd: testDir, planArgs: [] });
    const tempFile = path.join(testDir, '.tf-plan-checkr-plan.out');
    expect(fs.existsSync(tempFile)).toBe(false);
  });

  it('should keep plan.out in cwd when keep=true', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then echo "plandata" > "$3"; exit 0
elif [ "$1" = "show" ]; then echo '{"resource_changes":[]}'; exit 0; fi
`, { mode: 0o755 });

    runPlanWorkflow({ cli: mockCli, cwd: testDir, planArgs: [], keep: true });
    const kept = path.join(testDir, 'plan.out');
    expect(fs.existsSync(kept)).toBe(true);
    expect(fs.existsSync(path.join(testDir, '.tf-plan-checkr-plan.out'))).toBe(false);
  });

  it('should pass through extra plan args', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then echo "$@" > "${testDir}/args.txt"; touch "$3"; exit 0
elif [ "$1" = "show" ]; then echo '{"resource_changes":[]}'; exit 0; fi
`, { mode: 0o755 });

    runPlanWorkflow({
      cli: mockCli,
      cwd: testDir,
      planArgs: ['-var-file=prod.tfvars', '-target=module.foo'],
    });
    const args = fs.readFileSync(path.join(testDir, 'args.txt'), 'utf8');
    expect(args).toContain('-var-file=prod.tfvars');
    expect(args).toContain('-target=module.foo');
  });

  it('should throw if show command fails', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then touch "$3"; exit 0
elif [ "$1" = "show" ]; then exit 1; fi
`, { mode: 0o755 });

    expect(() => runPlanWorkflow({
      cli: mockCli,
      cwd: testDir,
      planArgs: [],
    })).toThrow('show command failed');
    expect(fs.existsSync(path.join(testDir, '.tf-plan-checkr-plan.out'))).toBe(false);
  });

  it('should throw on invalid JSON from show output', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    fs.writeFileSync(mockCli, `#!/bin/sh
if [ "$1" = "plan" ]; then touch "$3"; exit 0
elif [ "$1" = "show" ]; then echo 'not valid json'; exit 0; fi
`, { mode: 0o755 });

    expect(() => runPlanWorkflow({
      cli: mockCli,
      cwd: testDir,
      planArgs: [],
    })).toThrow('Error parsing JSON from show output');
    expect(fs.existsSync(path.join(testDir, '.tf-plan-checkr-plan.out'))).toBe(false);
  });
});
