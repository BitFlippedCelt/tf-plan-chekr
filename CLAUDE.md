# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

tf-plan-checkr — CLI tool that visualizes OpenTofu/Terraform plan JSON as an interactive HTML tree in the browser. Reads `plan.json` from stdin or file path, parses it into a hierarchical tree, generates a self-contained HTML file with embedded React UI, and opens it in the browser.

## Commands

```bash
bun run build        # Compile TypeScript → dist/ via Bun bundler
bun test             # Run all tests (bun:test framework)
bun test tests/parser.test.ts   # Run a single test file
```

No separate lint command — relies on TypeScript strict mode.

## Architecture

Data flows linearly through three layers:

```
stdin/file → index.ts (CLI) → parser.ts (tree builder) → template.ts (HTML generator) → browser
```

- **`src/index.ts`** — CLI entry point using `commander`. Handles stdin/file input, JSON validation, temp file writing, browser opening via `open`, and cleanup of old temp files (>60s).
- **`src/parser.ts`** — `buildTree()` converts flat `ResourceChange[]` into nested `PlanNode` tree. Splits dot-notation addresses into hierarchy, aggregates action counts and status upward from leaves to parents.
- **`src/template.ts`** — `generateHTML()` produces a self-contained HTML file embedding React 18 + Tailwind via CDN, with plan data injected as `window.PLAN_DATA`. React components (TreeNode, DiffViewer, StatusBadge, App) render entirely client-side.
- **`src/types.ts`** — Core interfaces: `ResourceChange` (matches OpenTofu/Terraform JSON schema) and `PlanNode` (hierarchical tree with status/action counts).

## Key Conventions

- **Status priority system**: ignore < noop < retained < change < add < delete < replace. Parent nodes inherit the highest-priority status from children.
- **Action mapping**: `['create']`→add, `['delete']`→delete, `['create','delete']`→replace, `['update']`→change, `['no-op']`→noop.
- **Temp files**: Named `tf-plan-viewer-XXXXXXXX.html` in OS temp dir. Cleaned up on startup if >60s old.
- **HTML security**: JSON data escapes `<` as `\u003c` to prevent script injection.
- **Test pattern**: CLI integration tests use `spawnSync` with `BROWSER=echo` env var to prevent browser opening. Tests use `bun:test` framework.
