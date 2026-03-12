# Switch to Bun Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fully transition the `tf-plan-viewer` project from Node.js/npm/tsc/vitest to Bun for package management, building, and testing.

**Architecture:** Use Bun's built-in bundler to create a single-file executable-ready JS bundle for Node.js compatibility. Replace Vitest with Bun's internal test runner.

**Tech Stack:** Bun runtime, Bun bundler, Bun test runner.

---

### Task 1: Clean Up Node.js/npm Artifacts

**Files:**
- Delete: `package-lock.json`
- Delete: `node_modules/` (handled via `rm -rf`)

**Step 1: Remove artifacts**
Run: `rm -rf package-lock.json node_modules`
Expected: Files are deleted.

**Step 2: Commit**
Run: `git add .` (if git is used, but we'll focus on the local environment)
Expected: Staged changes.

### Task 2: Install Dependencies with Bun

**Files:**
- Create: `bun.lockb` (automatic)
- Modify: `package.json` (version updates if any)

**Step 1: Run bun install**
Run: `bun install`
Expected: `bun.lockb` is created and `node_modules` is re-populated.

**Step 2: Verify dependencies**
Run: `bun pm list`
Expected: List of installed dependencies.

**Step 3: Commit**
Expected: Commit changes to `package.json` and `bun.lockb`.

### Task 3: Update Test Runner and Imports

**Files:**
- Modify: `tests/parser.test.ts`
- Modify: `tests/template.test.ts`
- Modify: `package.json`

**Step 1: Update Test Scripts in package.json**
Modify: `package.json`
```json
"scripts": {
  "test": "bun test"
}
```

**Step 2: Update parser.test.ts Imports**
Modify: `tests/parser.test.ts:1`
```typescript
import { describe, it, expect } from 'bun:test';
```

**Step 3: Update template.test.ts Imports**
Modify: `tests/template.test.ts:1`
```typescript
import { describe, it, expect } from 'bun:test';
```

**Step 4: Run tests with bun**
Run: `bun test`
Expected: All tests PASS.

**Step 5: Commit**

### Task 4: Configure Bun Build

**Files:**
- Modify: `package.json`

**Step 1: Update Build Script in package.json**
Modify: `package.json`
```json
"scripts": {
  "build": "bun build src/index.ts --outdir ./dist --target node --bundle"
}
```

**Step 2: Run build**
Run: `bun run build`
Expected: `dist/index.js` is generated.

**Step 3: Verify build output**
Run: `node dist/index.js --help`
Expected: Help message from `commander`.

**Step 4: Commit**

### Task 5: Final Cleanup and Validation

**Files:**
- Modify: `package.json` (remove vitest, tsc devDependencies if desired)
- Delete: `tsconfig.json` (optional, but keep it for editor support)

**Step 1: Remove unnecessary devDependencies**
Run: `bun remove vitest typescript @types/node` (optional, keep if needed for types)
Actually, let's keep `typescript` and `@types/node` for editor IntelliSense, but remove `vitest`.
Run: `bun remove vitest`

**Step 2: Final Test Run**
Run: `bun test`
Expected: PASS.

**Step 3: Final Commit**
