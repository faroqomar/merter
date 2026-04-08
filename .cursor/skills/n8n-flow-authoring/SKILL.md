---
name: n8n-flow-authoring
description: Design or update the N8N flows for ingestion, catalog generation, and approved publishing.
user-invocable: true
---

# N8N Flow Authoring

Use for Flow 1, Flow 2, Flow 3, and future related automations.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/n8n-automation.mdc`.
2. Define trigger, inputs, outputs, retries, and failure visibility.
3. Keep Convex as the durable store and N8N as orchestration.
4. Verify Flow 1 ends in review, not direct publish.
5. Verify Flow 3 only runs from manual approval.
