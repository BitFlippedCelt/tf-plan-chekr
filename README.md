# Terraform Plan Viewer

A CLI tool to visualize OpenTofu/Terraform plans as a hierarchical, interactive tree in your browser.

## Features

- **Hierarchical Tree View**: Visualize your infrastructure changes in a structured way.
- **Fuzzy Filtering**: Quickly find resources by name or address.
- **Expansion Controls**: Expand or collapse all nodes with a single click.
- **Detailed Diff**: See attribute changes with color-coded additions, deletions, and updates.
- **Status Badges**: Instantly identify the nature of changes (Add, Delete, Change, No-op).
- **Responsive Sidebar**: Adjust the width of the resource tree for better visibility.

## Installation

```bash
# Clone the repository
git clone https://github.com/greghorejsi/tf-plan-viewer.git
cd tf-plan-viewer

# Install dependencies
bun install

# Build the project
bun run build
```

## Usage

The tool expects a Terraform plan in JSON format. You can pipe the output directly from `tofu` or `terraform`.

### Piping from OpenTofu/Terraform

```bash
tofu plan -out plan.out && tofu show -json plan.out | tf-plan-viewer
```

### Reading from a File

If you have already saved the plan to a JSON file:

```bash
tofu show -json plan.out > plan.json
tf-plan-viewer plan.json
```

### Suppressing Tofu Output

To keep your terminal clean and only see the viewer output:

```bash
tofu plan -out plan.out > /dev/null && \
tofu show -json plan.out 2> /dev/null | tf-plan-viewer
```

## Development

- `bun run build`: Build the project into the `dist` directory.
- `bun test`: Run tests (if applicable).

## License

MIT
