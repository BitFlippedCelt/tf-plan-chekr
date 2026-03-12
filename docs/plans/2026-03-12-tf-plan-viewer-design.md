# tf-plan-viewer Design

**Date:** 2026-03-12

A CLI tool that reads Terraform/ToFu `plan.json` output and renders an interactive HTML visualization with tree-like navigation, status-coded resource graphs, and delta diffs.

---

## 1. CLI Interface

### Input Methods
- **File argument:** `tf-plan-viewer plan.json`
- **Pipe from stdin:** `terraform plan > plan.json | tf-plan-viewer`
  - Auto-detects: if stdin has data → use pipe, if not → look for `plan.json` in cwd

### Execution Mode
- Generates self-contained HTML file: `/tmp/tf-visual-NNNN.html`
- Opens browser via `open file://...` (Linux/macOS) or `start` (Windows)
- HTML service worker listens for tab/window close, then exits

### Port Management
- Increment port on conflict with warnings
- Example: `Warning: Port 3000 in use, using 3001 instead`

---

## 2. HTML Visualization

### Layout
- Full-screen, dark mode by default (toggleable)
- Interactive node-tree with expand/collapse nodes
- Click any node → slide-out right panel with resource details

### Status Color Codes
| Status  | Color   | Purpose                        |
|---------|---------|--------------------------------|
| noop    | green   | Resource unchanged             |
| retained| blue    | Resource will be kept          |
| add     | teal    | Resource will be created       |
| change  | yellow  | Resource attributes modified   |
| delete  | red     | Resource removed               |
| ignore  | grey    | Resource scope=ignore          |

### Node Behavior
- **Parent nodes:** Show aggregate status of children (dominant status)
  - Example: Parent = `noop` but tree has 1 `delete` → parent shows `yellow` badge with `noop (1Δ)`
- **Collapsed nodes:** Show count of child changes: `module.example ↓5`

### Delta on Expand
- **Resource address:** `module.vpc.public["prod"]_aws_security_group.main`
- **Apply actions badge:** `[add]` / `[change]` / `[delete]`
- **Attribute diff panel:**
  - `+` lines green: attributes being added
  - `-` lines red: attributes being removed
  - `~` lines yellow: modified attributes
  - `~known after apply`: expected post-apply attributes
  - `~computed`: values calculable by TF

---

## 3. Architecture

### CLI Layer (Node.js/TypeScript)
- Parse CLI args, stdin, or file
- Read `plan.json`, validate structure
- Extract list of changes from root object (`resource_changes` array)
- Recursive tree traversal to build resource hierarchy

### HTML/JS Layer
- Single HTML file with embedded CSS/JS
- React-like component tree (or vanilla JS if simpler)
- Recursive `TreeNode` component for hierarchy
- Click handlers for expand/collapse
- Right panel mounted conditionally with diff rendering

### No Server Bundle
- HTML file = self-contained viewer
- Browser opens and renders in-place
- Closes when browser tab/window closes

---

## 4. Data Model

**Input from `plan.json`:**

```json
{
  "resource_changes": [
    {
      "address": "aws_instance.web[0]",
      "mode": "managed",
      "type": "aws_instance",
      "name": "web",
      "index": 0,
      "provider_name": "registry.terraform.io/hashicorp/aws",
      "change": {
        "actions": ["create", "delete", "update"],
        "before": "{ ... }",
        "after": "{ ... }",
        "after_unknown": { "tags": { "env": { "value": "prod" } } }
      },
      "prior_state": {
        "attributes": { ... },
        "attributes_known_after_apply": { ... }
      },
      "future_state": {
        "attributes": { ... },
        "attributes_known_after_apply": { ... }
      }
    }
  ]
}
```

### Actions Semantics
| Actions Array                  | Status Display |
|-------------------------------|----------------|
| `["create"]`                  | `[add]` teal   |
| `["delete"]`                  | `[delete]` red |
| `["update"]`                  | `[change]` yellow |
| `[]`                          | noop green     |
| `["retain"]`                  | `[retained]` blue |
| `["no-op"]`                   | noop green     |

### Delta Extraction Logic
1. **After unknown:** Iterate `change.after_unknown` → generate "known after apply" entries
2. **Attribute changes:** Compare `change.before` vs `change.after`:
   - Keys in `after` but not `before` → `+` prefix
   - Keys in `before` but not `after` → `-` prefix
   - Keys in both with different values → `~` prefix
3. **Deep merge:** Nested objects recursively expanded

---

## 5. Error Handling

- Invalid JSON → error to stderr, exit code 1
- Malformed plan.json → show parse errors inline
- No changes found → show message "No changes to apply; plan.json is empty"

---

## 6. Success Criteria

- [ ] CLI invokes self-contained HTML file and opens browser
- [ ] Tree layout with vertical expand/collapse
- [ ] Node-level status colors (green/blue/teal/yellow/red/grey)
- [ ] Parent nodes show aggregated status of children
- [ ] Delta diff visible on node expand (with colored +/-/~ flags)
- [ ] Collapse shows child counts
- [ ] Optional dark mode toggle

---

## 7. Proposed Tech Stack

| Layer      | Tech Choice                      | Rationale                              |
|------------|----------------------------------|----------------------------------------|
| CLI        | TypeScript                       | Native npm support, TypeScript safety  |
| Dependency | `@hashicorp/terraform-schema`    | Parse `plan.json` safely               |
| Build      | No build (vanilla JS or Babel)   | Keep HTML self-contained for portability |
| Styling    | Embedded CSS + Tailwind CDN      | Dark mode, responsive, fast dev        |

---

## 8. Next Steps

Proceed to `/gsd:plan-phase` to create implementation plan with task breakdown.