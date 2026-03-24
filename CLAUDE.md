# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

tf-plan-checkr — CLI tool that visualizes OpenTofu/Terraform plan output as an interactive HTML tree in the browser. The binary is `tf-plan-checkr`. When run with no arguments in a tofu/terraform project directory, it auto-detects the CLI, runs plan+show, and opens the viewer. It also supports the original file/stdin modes via the `view` subcommand (which is also the default when a file path is given).

## Commands

```bash
bun run build        # Compile TypeScript → dist/ via Bun bundler
bun test             # Run all tests (bun:test framework)
bun test tests/parser.test.ts   # Run a single test file
```

No separate lint command — relies on TypeScript strict mode.

## Architecture

```
config.ts (user config) ─┐
                          ├─→ index.ts (CLI dispatch) → parser.ts → template.ts → browser
runner.ts (plan workflow) ─┘
```

- **`src/index.ts`** — CLI entry point using `commander`. Dispatches between the wrapper workflow (no args) and the viewer workflow (file/stdin). Handles temp file writing, browser opening via `open`, and cleanup of old temp files (>60s).
- **`src/config.ts`** — Loads `~/.tf-plan-checkr.json` user config. Provides the preferred CLI name and any other persistent defaults. CLI flags take precedence over config values.
- **`src/runner.ts`** — Implements the full plan workflow: detects tofu/terraform, runs `plan -out`, runs `show -json`, returns the plan JSON. Manages the `.tf-plan-checkr-plan.out` temp plan file.
- **`src/parser.ts`** — `buildTree()` converts flat `ResourceChange[]` into nested `PlanNode` tree. Splits dot-notation addresses into hierarchy, aggregates action counts and status upward from leaves to parents.
- **`src/template.ts`** — `generateHTML()` produces a self-contained HTML file embedding React 18 + Tailwind via CDN, with plan data injected as `window.PLAN_DATA`. React components (TreeNode, DiffViewer, StatusBadge, App) render entirely client-side.
- **`src/types.ts`** — Core interfaces: `ResourceChange` (matches OpenTofu/Terraform JSON schema) and `PlanNode` (hierarchical tree with status/action counts).

## Key Conventions

- **Status priority system**: ignore < noop < retained < change < add < delete < replace. Parent nodes inherit the highest-priority status from children.
- **Action mapping**: `['create']`→add, `['delete']`→delete, `['create','delete']`→replace, `['update']`→change, `['no-op']`→noop.
- **Temp HTML files**: Named `tf-plan-checkr-XXXXXXXX.html` in OS temp dir. Cleaned up on startup if >60s old. Also cleans up legacy `tf-plan-viewer-` prefix files.
- **Temp plan file**: Named `.tf-plan-checkr-plan.out` in the working directory. Removed after use unless `--keep` is passed.
- **Config file**: `~/.tf-plan-checkr.json` — parsed by `config.ts`. Currently supports `cli` field.
- **HTML security**: JSON data escapes `<` as `\u003c` to prevent script injection.
- **Test pattern**: CLI integration tests use `spawnSync` with `BROWSER=echo` env var to prevent browser opening. Tests use `bun:test` framework.
