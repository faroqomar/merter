---
name: convex-schema-functions
description: Create or update Convex schema, queries, mutations, and indexes for the dashboard data layer.
user-invocable: true
---

# Convex Schema Functions

Use for `dashboard/convex/` work.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/convex-nextjs.mdc`.
2. Define validators, indexes, and status transitions first.
3. Keep names aligned with the plan's table and function list.
4. Preserve fields required by review, publish, and catalog flows.
5. Re-check UI-facing data shapes before finishing.
