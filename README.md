# tf-plan-checkr

A CLI tool that visualizes OpenTofu/Terraform plan output as an interactive, hierarchical tree in your browser.

Pipe your plan JSON in, get a self-contained HTML file with a full React UI — no server required.

## Features

- **Hierarchical Tree View** — infrastructure changes displayed in a structured, collapsible tree
- **Fuzzy Filtering** — quickly find resources by name or address
- **Expand/Collapse All** — navigate large plans efficiently
- **Attribute Diff** — color-coded additions, deletions, and updates per resource
- **Status Badges** — instantly identify add, delete, change, replace, and no-op actions
- **Resizable Sidebar** — drag to adjust the resource tree width
- **Dark/Light Mode** — toggle with one click

## Installation

```bash
git clone https://github.com/BitFlippedCelt/tf-plan-checkr.git
cd tf-plan-checkr
bun install
bun run build
```

Optionally, link the binary globally:

```bash
bun link
```

## Usage

The tool reads an OpenTofu or Terraform plan in JSON format from stdin or a file path.

### Piping from OpenTofu

```bash
tofu plan -out plan.out && tofu show -json plan.out | tf-plan-viewer
```

### Piping from Terraform

```bash
terraform plan -out plan.out && terraform show -json plan.out | tf-plan-viewer
```

### Reading from a file

```bash
tofu show -json plan.out > plan.json
tf-plan-viewer plan.json
```

### Suppressing CLI output

```bash
tofu plan -out plan.out > /dev/null && \
tofu show -json plan.out 2>/dev/null | tf-plan-viewer
```

## Development

```bash
bun run build   # Compile TypeScript → dist/
bun test        # Run all tests
```

## License

[MIT](LICENSE)
