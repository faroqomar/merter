---
name: bootstrap-project
description: Bootstrap the repo from plan-only state into the initial local project structure for the Wholesale Catalog Automator.
user-invocable: true
---

# Bootstrap Project

Use when the repo needs the first implementation scaffolding.

## Sources

- `Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.cursor/rules/project-rules.mdc`

## Workflow

1. Confirm which phase is being bootstrapped.
2. Create only the folders and starter files needed for that phase.
3. Preserve the planned split between `scripts/`, `data/`, and `dashboard/`.
4. Add env examples or placeholders without committing secrets.
5. Update `.cursor/PROJECT_CONTEXT.md` if the real scaffold changes the planned folder shape.
