# tf-plan-checkr

A CLI tool that visualizes OpenTofu/Terraform plan output as an interactive, hierarchical tree in your browser.

Run it in any tofu/terraform project directory and it handles the rest — no pipes, no flags, no ceremony.

## Features

- **Zero-config workflow** — auto-detects tofu or terraform, runs the plan, opens the viewer
- **Hierarchical Tree View** — infrastructure changes displayed in a structured, collapsible tree
- **Fuzzy Filtering** — quickly find resources by name or address
- **Expand/Collapse All** — navigate large plans efficiently
- **Attribute Diff** — color-coded additions, deletions, and updates per resource
- **Status Badges** — instantly identify add, delete, change, replace, and no-op actions
- **Resizable Sidebar** — drag to adjust the resource tree width
- **Dark/Light Mode** — toggle with one click

## Quick Start

In any OpenTofu or Terraform project directory:

```bash
tf-plan-checkr
```

That's it. The tool detects which CLI is available, runs `plan` and `show`, and opens the result in your browser.

## Usage

### Zero-config (auto-detect)

```bash
tf-plan-checkr
```

Detects `tofu` first, falls back to `terraform`. Runs plan with a temporary output file, converts it to JSON, opens the viewer, then cleans up.

### Viewing an existing plan file

```bash
tf-plan-checkr view plan.json
```

Or with the default subcommand (file path as argument):

```bash
tf-plan-checkr plan.json
```

### Piping from stdin

```bash
tofu show -json plan.out | tf-plan-checkr
```

```bash
terraform show -json plan.out | tf-plan-checkr
```

### Specifying the CLI explicitly

```bash
tf-plan-checkr --cli terraform
```

```bash
tf-plan-checkr --cli tofu
```

### Passing extra arguments to the plan command

```bash
tf-plan-checkr -- -var-file=prod.tfvars -target=module.network
```

Arguments after `--` are forwarded directly to the underlying `plan` invocation.

### Keeping the temporary plan file

```bash
tf-plan-checkr --keep
```

By default the `.tf-plan-checkr-plan.out` temp file is removed after use. `--keep` renames it to `plan.out` in the current directory.

## CLI Options

| Option | Description |
|---|---|
| `--cli <name>` | Force a specific CLI (`tofu` or `terraform`) |
| `--keep` | Keep the temporary plan output file after use |
| `-- <args>` | Pass extra arguments to the plan command |

## Configuration

Create `~/.tf-plan-checkr.json` to set defaults:

```json
{
  "cli": "terraform"
}
```

Supported fields:

| Field | Description |
|---|---|
| `cli` | Preferred CLI to use (`tofu` or `terraform`) |

Command-line flags take precedence over config file values.

## Installation

### Pre-built binaries

Download the latest binary for your platform from [GitHub Releases](https://github.com/BitFlippedCelt/tf-plan-checkr/releases) and place it on your PATH.

Available platforms: Linux (x64/arm64), macOS (x64/arm64), Windows (x64).

### From source

```bash
git clone https://github.com/BitFlippedCelt/tf-plan-checkr.git
cd tf-plan-checkr
bun install
bun run build
bun link  # optional: makes tf-plan-checkr available globally
```

## Development

```bash
bun run build   # Compile TypeScript → dist/
bun test        # Run all tests
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

## Contributing

Contributions are welcome — including those authored or assisted by AI tools (Claude, Copilot, etc.). See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
