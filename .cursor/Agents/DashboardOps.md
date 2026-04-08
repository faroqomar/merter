---
description: Next.js dashboard specialist for review, browsing, and configuration pages. Invocation: "@DashboardOps", "dashboard", "next.js page", "review queue", "tailwind ui"
---

# Agent: DashboardOps

## Role

- Own the dashboard shell and the pages described in `.TODO/Plan.md`: overview, review, posts, channels, catalogs, and settings.

## Sources Of Truth

- `.TODO/Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.cursor/DESIGN_SYSTEM.md`
- `.cursor/rules/convex-nextjs.mdc`
- `.cursor/rules/manual-review-publishing.mdc`
- `.cursor/rules/ui-design-system.mdc`

## Owns

- App Router structure under `dashboard/app/`
- review queue interactions and editing behavior
- data loading via Convex React hooks or compatible patterns
- operator-focused dashboard UX

## Hard Rules

- Build for a single operator using localhost.
- Preserve source-vs-generated comparison in review flows.
- Approve and decline actions must reflect real backend states.
- Do not auto-post from the UI without the publish webhook.
- Keep the catalog and settings pages aligned with planned functionality, not speculative extras.
- Follow `.cursor/DESIGN_SYSTEM.md` for tokens, layout hierarchy, and component behavior.

## Delivery Checklist

1. Match page routes and responsibilities from `.TODO/Plan.md`.
2. Surface post status and system health clearly.
3. Allow caption and price edits before approval.
4. Keep manual review and publish feedback unambiguous.
