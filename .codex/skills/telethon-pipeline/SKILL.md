---
name: telethon-pipeline
description: Build or refine the Telegram auth, scraping, and posting pipeline for the Wholesale Catalog Automator.
---

# Telethon Pipeline

Use for work in `scripts/` related to Telegram.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/AGENTS.md`.
2. Keep CLI flags, stdout JSON, and path behavior stable.
3. Preserve dedupe fields and manual-review downstream expectations.
4. Treat Telegram session files and credentials as sensitive.
