# Release Workflow Design

## Summary

Add a GitHub Actions workflow that builds standalone binaries for 5 platform targets and publishes them as a GitHub Release when a `v*` tag is pushed.

## Trigger

Push a semver tag matching `v*` (e.g., `v1.0.0`, `v2.1.3`).

The existing CI workflow (`.github/workflows/ci.yml`) should be updated to exclude tag pushes so it doesn't double-run.

## Version Sync

The workflow extracts the version from the tag (strips the `v` prefix) and updates `package.json` version to match before building. This ensures the binary reports the correct version via `--version`. The version update is build-time only — it is not committed back to the repo.

## Build Targets

Bun's `--compile` flag produces a single self-contained executable with no runtime dependency. Cross-compilation is supported via `--target`.

| Platform | Arch | Bun Target | Output Filename |
|---|---|---|---|
| Linux | x64 | `bun-linux-x64` | `tf-plan-checkr-linux-x64` |
| Linux | arm64 | `bun-linux-arm64` | `tf-plan-checkr-linux-arm64` |
| macOS | x64 | `bun-darwin-x64` | `tf-plan-checkr-darwin-x64` |
| macOS | arm64 | `bun-darwin-arm64` | `tf-plan-checkr-darwin-arm64` |
| Windows | x64 | `bun-windows-x64` | `tf-plan-checkr-windows-x64.exe` |

Build command per target:
```bash
bun build ./src/index.ts --compile --target=<bun-target> --outfile=<output-filename>
```

All 5 binaries are built on a single `ubuntu-latest` runner via Bun's cross-compilation support.

## GitHub Release

Created using `gh release create` or the `softprops/action-gh-release` action:

- **Tag:** The pushed tag (e.g., `v1.0.0`)
- **Name:** The tag name
- **Body:** Auto-generated release notes from commits since previous tag (GitHub's built-in `generate_release_notes: true`)
- **Assets:** All 5 binaries attached

## File Changes

### New
- `.github/workflows/release.yml` — The release workflow

### Modified
- `.github/workflows/ci.yml` — Add tag exclusion to push trigger:
  ```yaml
  on:
    push:
      branches: [main]
      tags-ignore: ['v*']
  ```

## Workflow Steps

1. Checkout code
2. Set up Bun
3. Install dependencies
4. Run tests (gate: don't release broken code)
5. Extract version from tag, update package.json
6. Build all 5 targets in parallel (or sequentially — they're fast)
7. Create GitHub Release with all binaries attached

## Permissions

The workflow needs `contents: write` permission to create releases and upload assets.
