# Wrapper Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a full-workflow mode to `tf-plan-checkr` that auto-detects tofu/terraform, runs plan + show, and opens the interactive viewer.

**Architecture:** New `src/config.ts` loads `~/.tf-plan-checkr.json`. New `src/runner.ts` handles CLI detection, subprocess execution, and temp file lifecycle. Existing `src/index.ts` is restructured from a flat command into a subcommand-based CLI with `view` as the default. The viewer pipeline (parser → template → browser) is unchanged.

**Tech Stack:** Bun, TypeScript, commander, node:child_process (spawnSync), node:fs, node:os

**Spec:** `docs/superpowers/specs/2026-03-24-wrapper-command-design.md`

---

### Task 1: Config Module

**Files:**
- Create: `src/config.ts`
- Create: `tests/config.test.ts`

- [ ] **Step 1: Write failing tests for config loading**

```typescript
// tests/config.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  const testDir = path.join(os.tmpdir(), `tf-plan-checkr-test-${Math.random().toString(36).substring(2, 8)}`);
  const configPath = path.join(testDir, '.tf-plan-checkr.json');

  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('should return defaults when config file does not exist', () => {
    const config = loadConfig(path.join(testDir, 'nonexistent.json'));
    expect(config).toEqual({});
  });

  it('should parse valid config with cli field', () => {
    fs.writeFileSync(configPath, JSON.stringify({ cli: 'terraform' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBe('terraform');
  });

  it('should return defaults for malformed JSON', () => {
    fs.writeFileSync(configPath, '{not valid json!!!');
    const config = loadConfig(configPath);
    expect(config).toEqual({});
  });

  it('should return defaults when cli field is missing', () => {
    fs.writeFileSync(configPath, JSON.stringify({ other: 'value' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBeUndefined();
  });

  it('should accept custom binary names in cli field', () => {
    fs.writeFileSync(configPath, JSON.stringify({ cli: '/usr/local/bin/tofu-custom' }));
    const config = loadConfig(configPath);
    expect(config.cli).toBe('/usr/local/bin/tofu-custom');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test tests/config.test.ts`
Expected: FAIL — `loadConfig` not found

- [ ] **Step 3: Implement config module**

```typescript
// src/config.ts
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

export interface Config {
  cli?: string;
}

const DEFAULT_CONFIG_PATH = path.join(os.homedir(), '.tf-plan-checkr.json');

export function loadConfig(configPath: string = DEFAULT_CONFIG_PATH): Config {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const config: Config = {};
    if (typeof parsed.cli === 'string') {
      config.cli = parsed.cli;
    }
    return config;
  } catch {
    return {};
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test tests/config.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/config.ts tests/config.test.ts
git commit -m "feat: add config module for ~/.tf-plan-checkr.json"
```

---

### Task 2: Runner Module — CLI Detection

**Files:**
- Create: `src/runner.ts`
- Create: `tests/runner.test.ts`

- [ ] **Step 1: Write failing tests for CLI detection**

```typescript
// tests/runner.test.ts
import { describe, it, expect } from 'bun:test';
import { detectCli } from '../src/runner';

describe('detectCli', () => {
  it('should return --cli flag value when provided', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: undefined });
    expect(result).toBe('terraform');
  });

  it('should return config cli when no flag provided', () => {
    const result = detectCli({ cliFlag: undefined, configCli: 'tofu' });
    expect(result).toBe('tofu');
  });

  it('should prefer --cli flag over config', () => {
    const result = detectCli({ cliFlag: 'terraform', configCli: 'tofu' });
    expect(result).toBe('terraform');
  });

  it('should auto-detect tofu on PATH when no flag or config', () => {
    // This test depends on what's installed; we test the logic with a
    // custom finder function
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test tests/runner.test.ts`
Expected: FAIL — `detectCli` not found

- [ ] **Step 3: Implement detectCli**

```typescript
// src/runner.ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test tests/runner.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/runner.ts tests/runner.test.ts
git commit -m "feat: add CLI auto-detection with config and flag override"
```

---

### Task 3: Runner Module — Plan Workflow

**Files:**
- Modify: `src/runner.ts`
- Modify: `tests/runner.test.ts`

- [ ] **Step 1: Write failing tests for runPlanWorkflow**

Add to `tests/runner.test.ts`:

```typescript
import { beforeEach, afterEach, describe, it, expect } from 'bun:test';
import { detectCli, runPlanWorkflow } from '../src/runner';
import * as os from 'node:os';
import * as fs from 'node:fs';
import * as path from 'node:path';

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
      cli: 'false', // `false` command always exits 1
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
    // Create a mock script that simulates plan + show
    const mockCli = path.join(testDir, 'mock-tofu');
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
    // temp file should be gone
    expect(fs.existsSync(path.join(testDir, '.tf-plan-checkr-plan.out'))).toBe(false);
  });

  it('should pass through extra plan args', () => {
    const mockCli = path.join(testDir, 'mock-tofu');
    // Script writes all args to a file so we can verify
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
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test tests/runner.test.ts`
Expected: FAIL — `runPlanWorkflow` not found

- [ ] **Step 3: Implement runPlanWorkflow**

Add to `src/runner.ts`:

```typescript
import { ResourceChange } from './types';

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

  // Register cleanup for signals — must exit after cleanup since
  // registering a listener suppresses Node's default signal behavior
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
    // Run plan
    const planResult = spawnSync(cli, ['plan', '-out', tempPlanPath, ...planArgs], {
      cwd,
      stdio: ['inherit', 'inherit', 'inherit'],
    });

    if (planResult.status !== 0) {
      cleanup();
      throw new SubprocessError(`plan command failed with exit code ${planResult.status}`, planResult.status ?? 1);
    }

    // Run show
    const showResult = spawnSync(cli, ['show', '-json', tempPlanPath], {
      cwd,
      stdio: ['inherit', 'pipe', 'inherit'],
      encoding: 'utf8',
    });

    if (showResult.status !== 0) {
      cleanup();
      throw new SubprocessError(`show command failed with exit code ${showResult.status}`, showResult.status ?? 1);
    }

    const planJson: PlanJson = JSON.parse(showResult.stdout);

    // Cleanup or keep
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test tests/runner.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/runner.ts tests/runner.test.ts
git commit -m "feat: add plan workflow runner with temp file management"
```

---

### Task 4: Restructure CLI — Subcommand and Binary Rename

**Files:**
- Modify: `src/index.ts`
- Modify: `package.json`

- [ ] **Step 1: Update package.json**

Change `name` and `bin` entry:

```json
{
  "name": "tf-plan-checkr",
  "bin": {
    "tf-plan-checkr": "dist/index.js"
  }
}
```

- [ ] **Step 2: Rewrite src/index.ts with subcommand structure**

```typescript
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
  await open(tmpPath);
}

async function run() {
  const program = new Command();

  program
    .name('tf-plan-checkr')
    .description('An OpenTofu/Terraform plan visualizer')
    .version('1.0.0');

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
```

- [ ] **Step 3: Build and verify it compiles**

Run: `bun run build`
Expected: Compiles successfully

- [ ] **Step 4: Commit**

```bash
git add src/index.ts package.json
git commit -m "feat: restructure CLI with view subcommand and binary rename"
```

---

### Task 5: Update CLI Tests

**Files:**
- Modify: `tests/cli.test.ts`

- [ ] **Step 1: Rewrite CLI tests for new binary name and subcommand**

Replace `tests/cli.test.ts` with:

```typescript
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
      env: { ...process.env, BROWSER: 'echo' }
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
      env: { ...process.env, BROWSER: 'echo' },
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
      env: { ...process.env, BROWSER: 'echo' },
      encoding: 'utf8'
    });

    expect(fs.existsSync(oldNew)).toBe(false);
    expect(fs.existsSync(oldLegacy)).toBe(false);

    const match = result.stdout.match(/Generated HTML: (.*\.html)/);
    if (match?.[1]) fs.unlinkSync(match[1].trim());
  });
});
```

- [ ] **Step 2: Build and run tests**

Run: `bun run build && bun test tests/cli.test.ts`
Expected: All tests PASS

- [ ] **Step 3: Run full test suite**

Run: `bun test`
Expected: All tests PASS

- [ ] **Step 4: Commit**

```bash
git add tests/cli.test.ts
git commit -m "test: update CLI tests for subcommand structure and binary rename"
```

---

### Task 6: Update Documentation

**Files:**
- Modify: `README.md`
- Modify: `CLAUDE.md`

- [ ] **Step 1: Update README.md**

Key changes:
- Installation: binary name is `tf-plan-checkr`
- Usage section: show the zero-config workflow as primary (`tf-plan-checkr` in a tofu/terraform project)
- Add sections for: full workflow, viewing files, stdin piping, `--cli` flag, `--keep` flag, `--` passthrough args
- Add config file documentation (`~/.tf-plan-checkr.json`)
- Keep the alias section as a "Manual Workflow" alternative

- [ ] **Step 2: Update CLAUDE.md**

Update to reflect:
- Binary rename from `tf-plan-viewer` to `tf-plan-checkr`
- New files: `src/config.ts`, `src/runner.ts`
- Updated architecture: `config.ts (config) → runner.ts (CLI detect + subprocess) → index.ts (CLI dispatch) → parser.ts → template.ts → browser`
- Temp file prefix change

- [ ] **Step 3: Build and run full test suite**

Run: `bun run build && bun test`
Expected: All tests PASS

- [ ] **Step 4: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: update README and CLAUDE.md for wrapper command"
```
