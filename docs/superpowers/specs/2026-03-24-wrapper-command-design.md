# tf-plan-checkr Wrapper Command Design

## Summary

Add a full-workflow mode to `tf-plan-checkr` that auto-detects `tofu`/`terraform`, runs `plan` + `show -json`, and opens the interactive viewer — replacing the multi-step shell alias users currently need.

## CLI Interface

```
tf-plan-checkr                                        # default subcommand = view, runs full workflow
tf-plan-checkr view                                   # same as above
tf-plan-checkr view plan.json                         # view existing JSON file
cat plan.json | tf-plan-checkr view                   # view from stdin
tf-plan-checkr view --cli terraform                   # override CLI auto-detection
tf-plan-checkr view --keep                            # keep plan.out in cwd after viewing
tf-plan-checkr view -- -var-file=prod.tfvars          # pass args through to plan command
tf-plan-checkr view --keep -- -target=module.foo      # combine flags with passthrough
```

When no file argument is provided and stdin is not piped, the `view` subcommand runs the full plan workflow. When a file is given or stdin is detected, it views the JSON directly (current behavior).

`view` is the default subcommand — running `tf-plan-checkr` with no arguments is equivalent to `tf-plan-checkr view`.

Arguments after `--` are passed through verbatim to the `<cli> plan` command. These are ignored when viewing from a file or stdin.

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

Optional file. Only `cli` field for now. Missing file or missing field is not an error — falls through to PATH detection. If `cli` contains a value other than `"tofu"` or `"terraform"`, treat it as a custom binary path and validate it exists on PATH before use; error if not found.

## Full Workflow

When `view` runs without a file/stdin:

1. Register SIGINT/SIGTERM handler to clean up temp files on interrupt
2. Resolve CLI binary (detection order above)
3. Spawn `<cli> plan -out <tmpfile> [-- passthrough args]` in cwd
   - Temp file named `.tf-plan-checkr-plan.out` to avoid clashing with user files
   - If `.tf-plan-checkr-plan.out` already exists, overwrite it (tool-managed file)
   - stdout/stderr inherited so user sees plan progress
4. Spawn `<cli> show -json <tmpfile>`, capture stdout
   - stderr inherited for progress output
5. Parse captured JSON, build tree, generate HTML, open browser
6. Cleanup:
   - If `--keep`: rename `.tf-plan-checkr-plan.out` → `plan.out` in cwd (overwrites existing `plan.out` — documented behavior)
   - Otherwise: delete `.tf-plan-checkr-plan.out`
7. Deregister signal handler

Both subprocess calls fail fast — if `plan` fails, don't run `show`. Clean up temp file and exit with the subprocess exit code. Signal handler ensures cleanup on Ctrl+C during long-running `plan` operations.

## File Changes

### Modified

- **`src/index.ts`** — Rename command to `tf-plan-checkr`. Restructure as subcommand-based CLI with `view` as default. Add `--cli`, `--keep` options, and `--` passthrough. Replace the current `'-'` default positional arg with three-way dispatch: file arg → file mode, `!isTTY` → stdin mode, otherwise → full workflow. This is a breaking change to the CLI interface (previously defaulted to stdin).
- **`package.json`** — Rename both `name` and `bin` entry from `tf-plan-viewer` to `tf-plan-checkr`.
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
- Config `cli` value not found on PATH: error with the specific binary name that was configured
- `plan` fails: surface exit code and stderr, clean up temp file, don't proceed to `show`
- `show` fails: surface exit code and stderr, clean up temp plan file
- Invalid JSON from `show`: error message, clean up temp file
- Config file malformed: ignore silently, fall through to PATH detection
- SIGINT/SIGTERM during workflow: clean up `.tf-plan-checkr-plan.out` before exiting

## Breaking Changes

- The binary is renamed from `tf-plan-viewer` to `tf-plan-checkr`
- Running with no arguments now triggers the full workflow instead of reading stdin
- To read from stdin explicitly, pipe to `tf-plan-checkr view` (stdin is auto-detected via `isTTY`)
- The HTML temp file prefix changes from `tf-plan-viewer-` to `tf-plan-checkr-`; the cleanup function should match both prefixes for a transition period

## Stdin Detection

Use `process.stdin.isTTY` to distinguish piped input from interactive terminal:
- `isTTY === true` or `undefined` with no file arg → full workflow mode
- `isTTY === false` → stdin mode (current behavior)
- File arg provided → file mode (current behavior)
