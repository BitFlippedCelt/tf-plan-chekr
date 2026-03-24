# Contributing to tf-plan-checkr

Thanks for your interest in contributing. This document covers how to get set up and what we expect from contributions.

## Getting Started

```bash
git clone https://github.com/BitFlippedCelt/tf-plan-checkr.git
cd tf-plan-checkr
bun install
bun run build
bun test
```

Requires [Bun](https://bun.sh) v1.0+.

## Making Changes

1. Fork the repo and create a branch from `main`
2. Write your code
3. Add or update tests for your changes
4. Run `bun test` and make sure all tests pass
5. Run `bun run build` to verify the project compiles
6. Commit using [conventional commits](https://www.conventionalcommits.org/) (e.g., `feat:`, `fix:`, `docs:`)
7. Open a pull request against `main`

## Project Structure

```
src/index.ts      CLI entry point and subcommand dispatch
src/config.ts     Config file loading (~/.tf-plan-checkr.json)
src/runner.ts     CLI detection and plan workflow execution
src/parser.ts     Plan JSON → tree builder
src/template.ts   HTML/React viewer generator
src/types.ts      Shared TypeScript interfaces
tests/            Tests (bun:test framework)
```

## Testing

Tests use the `bun:test` framework. Run them with:

```bash
bun test                        # all tests
bun test tests/parser.test.ts   # single file
```

CLI integration tests spawn the built binary via `spawnSync`. If you modify `src/index.ts`, rebuild before running CLI tests:

```bash
bun run build && bun test tests/cli.test.ts
```

## AI-Assisted Contributions

Contributions authored or assisted by AI tools (Claude, GitHub Copilot, ChatGPT, etc.) are welcome. We ask that:

- You review and understand the code before submitting
- Tests pass and cover the changes
- The contribution follows the same standards as any other PR

This project itself was built with assistance from Claude Code.

## Reporting Issues

Open an issue on GitHub. Include:

- What you expected to happen
- What actually happened
- Steps to reproduce
- Your platform and version (`tf-plan-checkr --version`)

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
