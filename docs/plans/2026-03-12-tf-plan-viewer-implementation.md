# tf-plan-viewer Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a CLI tool that parses Terraform `plan.json`, transforms it into a hierarchical tree, and opens an interactive, self-contained HTML visualization.

**Architecture:** A TypeScript CLI handles file/stdin input and transforms the flat resource list into a recursive tree. This tree is then injected into a template HTML file containing a React-based (via CDN/No-build) UI for interactive navigation.

**Tech Stack:** TypeScript, Node.js, React (CDN), Tailwind CSS (CDN).

---

### Task 1: Project Initialization

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/types.ts`

**Step 1: Create package.json**
```json
{
  "name": "tf-plan-viewer",
  "version": "0.1.0",
  "bin": {
    "tf-plan-viewer": "./dist/index.js"
  },
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run"
  },
  "dependencies": {
    "commander": "^11.0.0",
    "open": "^9.1.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "@types/node": "^20.0.0",
    "vitest": "^1.0.0"
  }
}
```

**Step 2: Create tsconfig.json**
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "CommonJS",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

**Step 3: Define Tree Types in `src/types.ts`**
```typescript
export interface ResourceChange {
  address: string;
  type: string;
  name: string;
  change: {
    actions: string[];
    before: any;
    after: any;
    after_unknown: any;
  };
}

export interface PlanNode {
  name: string;
  fullName: string;
  status: string; // noop, add, change, delete, retained, ignore
  changeCount: number;
  resource?: ResourceChange;
  children: Record<string, PlanNode>;
}
```

**Step 4: Commit**
```bash
git add package.json tsconfig.json src/types.ts
git commit -m "chore: initialize project and types"
```

---

### Task 2: Tree Parser Implementation

**Files:**
- Create: `src/parser.ts`
- Create: `tests/parser.test.ts`

**Step 1: Write the failing test for address parsing**
```typescript
import { describe, it, expect } from 'vitest';
import { buildTree } from '../src/parser';

describe('buildTree', () => {
  it('should parse flat addresses into a nested tree', () => {
    const mockChanges = [
      {
        address: 'module.vpc.aws_vpc.main',
        type: 'aws_vpc',
        name: 'main',
        change: { actions: ['create'], before: null, after: {}, after_unknown: {} }
      }
    ];
    const tree = buildTree(mockChanges as any);
    expect(tree.children['module']).toBeDefined();
    expect(tree.children['module'].children['vpc']).toBeDefined();
    expect(tree.children['module'].children['vpc'].children['aws_vpc.main']).toBeDefined();
  });
});
```

**Step 2: Implement `buildTree` in `src/parser.ts`**
Implement logic to split addresses by `.` and recursively build `PlanNode` objects. Use a dominant status aggregator (e.g., if any child is `delete`, parent is marked for attention).

**Step 3: Run tests and verify**
`npm test`

**Step 4: Commit**
```bash
git add src/parser.ts tests/parser.test.ts
git commit -m "feat: implement tree parser for terraform addresses"
```

---

### Task 3: CLI Wrapper and HTML Generator

**Files:**
- Create: `src/template.ts`
- Create: `src/index.ts`

**Step 1: Create HTML template in `src/template.ts`**
This holds the skeleton with placeholders for `{{PLAN_DATA}}` and `{{THEME}}`.

**Step 2: Implement CLI in `src/index.ts`**
Handle `process.stdin` (for pipes) and file paths. Use `open` package to trigger browser.

**Step 3: Commit**
```bash
git add src/template.ts src/index.ts
git commit -m "feat: add cli wrapper and html generation"
```

---

### Task 4: Interactive React UI

**Files:**
- Modify: `src/template.ts`

**Step 1: Implement Recursive Tree component**
Write the React component that renders the `PlanNode` hierarchy with Tailwind classes for teal, yellow, red, etc.

**Step 2: Implement Diff Panel**
Add a side panel that shows the JSON diff using `+`/`-`/`~` prefixes.

**Step 3: Commit**
```bash
git add src/template.ts
git commit -m "feat: implement interactive tree UI and diff viewer"
```
