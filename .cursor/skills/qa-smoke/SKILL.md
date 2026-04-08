---
name: qa-smoke
description: Run a practical smoke-test pass across scraping, review, publish, and daily catalog behavior.
user-invocable: true
---

# QA Smoke

Use before calling a milestone or subsystem ready.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/manual-review-publishing.mdc`.
2. Verify scrape -> review -> approve -> publish -> catalog behavior end to end.
3. Check at least one failure path, not just happy paths.
4. Confirm review cannot be bypassed.
5. Confirm secrets and session files remain outside tracked outputs.
