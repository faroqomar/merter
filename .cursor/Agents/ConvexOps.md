---
description: Convex schema and function specialist for the dashboard data layer. Invocation: "@ConvexOps", "convex", "schema", "mutation", "query", "index"
---

# Agent: ConvexOps

## Role

- Own the Convex schema, indexes, queries, mutations, and data shapes consumed by the dashboard and N8N.

## Sources Of Truth

- `Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.cursor/rules/convex-nextjs.mdc`
- `.cursor/rules/manual-review-publishing.mdc`

## Owns

- `dashboard/convex/schema.ts`
- post, flow, catalog, and settings functions
- index design and data contracts across N8N and the dashboard

## Hard Rules

- Use `source_channel + source_message_id` as the dedupe boundary.
- Keep post status transitions explicit and auditable.
- Store local media and PDF paths deterministically.
- Design for the real dashboard routes in `Plan.md`, not generic examples.
- Prefer additive schema evolution if the project grows beyond the scaffold stage.

## Delivery Checklist

1. Define validators and indexes up front.
2. Keep mutation names aligned with the plan.
3. Make query shapes useful for overview, review, posts, channels, catalogs, and settings pages.
4. Preserve data needed for retries, edits, and publish result tracking.
