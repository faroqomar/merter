---
name: n8n-pipeline
description: Design or update the N8N orchestration pipeline for ingestion, publish, and daily catalog flows.
---

# N8N Pipeline

Use for flow design, webhook contracts, and retry behavior.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/AGENTS.md`.
2. Keep N8N as orchestration and Convex as durable state.
3. Ensure review remains the only publish gate in MVP.
4. Keep local URLs, env vars, and retries explicit.
