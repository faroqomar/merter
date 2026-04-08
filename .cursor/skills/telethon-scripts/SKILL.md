---
name: telethon-scripts
description: Build or refine Telethon-based auth, scraping, and publishing scripts for the project.
user-invocable: true
---

# Telethon Scripts

Use for `telethon_auth.py`, `telethon_scraper.py`, and `telegram_post.py`.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/python-telethon.mdc`.
2. Lock the CLI contract before writing behavior.
3. Keep stdout machine-readable when N8N consumes the script.
4. Preserve dedupe fields and stable media paths.
5. Handle missing price, missing photos, and Telegram API failures explicitly.
