---
name: local-runbook
description: Set up or refine local env files, directories, startup scripts, and process-management steps.
user-invocable: true
---

# Local Runbook

Use for `.env`, `.env.local`, `start.sh`, PM2, ports, and path setup.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/local-secrets.mdc`.
2. Define required env vars without storing values.
3. Confirm path assumptions for scripts, data, fonts, and session files.
4. Keep localhost ports explicit.
5. Document prerequisites before assuming local services exist.
