# tf-plan-checkr Wrapper Command Design

## Summary

Add a full-workflow mode to `tf-plan-checkr` that auto-detects `tofu`/`terraform`, runs `plan` + `show -json`, and opens the interactive viewer — replacing the multi-step shell alias users currently need.

## CLI Interface

```
tf-plan-checkr                              # default subcommand = view, runs full workflow
tf-plan-checkr view                         # same as above
tf-plan-checkr view plan.json               # view existing JSON file
cat plan.json | tf-plan-checkr view         # view from stdin
tf-plan-checkr view --cli terraform         # override CLI auto-detection
tf-plan-checkr view --keep                  # copy plan.out to cwd after viewing
```

When no file argument is provided and stdin is not piped, the `view` subcommand runs the full plan workflow. When a file is given or stdin is detected, it views the JSON directly (current behavior).

`view` is the default subcommand — running `tf-plan-checkr` with no arguments is equivalent to `tf-plan-checkr view`.

## CLI Auto-Detection

Resolution order (first wins):

1. `--cli <name>` flag
2. `cli` field in `~/.tf-plan-checkr.json`
3. `tofu` on PATH
4. `terraform` on PATH
5. Error: "No OpenTofu or Terraform CLI found. Install tofu or terraform, or set cli in ~/.tf-plan-checkr.json"

Detection uses `which`/`command -v` equivalent (Bun's `Bun.which()` or `child_process` exec).

## Config File

Path: `~/.tf-plan-checkr.json`

```json
{
  "cli": "tofu"
}
```

Optional file. Only `cli` field for now. Missing file or missing field is not an error — falls through to PATH detection.

## Full Workflow

When `view` runs without a file/stdin:

1. Resolve CLI binary (detection order above)
2. Spawn `<cli> plan -out <tmpfile>` in cwd
   - Temp file named `.tf-plan-checkr-plan.out` to avoid clashing with user files
   - stdout/stderr inherited so user sees plan progress
3. Spawn `<cli> show -json <tmpfile>`, capture stdout
   - stderr inherited for progress output
4. Parse captured JSON, build tree, generate HTML, open browser
5. Cleanup:
   - If `--keep`: copy `.tf-plan-checkr-plan.out` → `plan.out` in cwd, then delete temp
   - Otherwise: delete `.tf-plan-checkr-plan.out`

Both subprocess calls fail fast — if `plan` fails, don't run `show`. Exit with the subprocess exit code.

## File Changes

### Modified

- **`src/index.ts`** — Rename command to `tf-plan-checkr`. Restructure as subcommand-based CLI with `view` as default. Add `--cli` and `--keep` options. Detect stdin vs file vs workflow mode and dispatch accordingly.
- **`package.json`** — Rename `bin` entry from `tf-plan-viewer` to `tf-plan-checkr`.
- **`README.md`** — Update installation, usage examples, and document config file.
- **`CLAUDE.md`** — Update to reflect new architecture.

### New

- **`src/runner.ts`** — Workflow runner: CLI detection (which binary to use), subprocess execution (`plan` + `show`), temp file management, `--keep` logic. Exports `runPlanWorkflow(options)` and `detectCli(options)`.
- **`src/config.ts`** — Load and parse `~/.tf-plan-checkr.json`. Returns typed config object with defaults for missing fields. Silently returns defaults if file missing/malformed.

### Tests

- **`tests/config.test.ts`** — Config loading: valid file, missing file, malformed JSON, missing fields.
- **`tests/runner.test.ts`** — CLI detection logic (mock PATH), subprocess orchestration, temp file cleanup, `--keep` behavior.
- **`tests/cli.test.ts`** — Update existing CLI integration tests for new binary name and subcommand structure.

## Error Handling

- No CLI found: clear message listing both `tofu` and `terraform`, suggest config file
- `plan` fails: surface exit code and stderr, don't proceed to `show`
- `show` fails: surface exit code and stderr, clean up temp plan file
- Invalid JSON from `show`: error message, clean up temp file
- Config file malformed: ignore silently, fall through to PATH detection

## Stdin Detection

Use `process.stdin.isTTY` to distinguish piped input from interactive terminal:
- `isTTY === true` or `undefined` with no file arg → full workflow mode
- `isTTY === false` → stdin mode (current behavior)
- File arg provided → file mode (current behavior)
