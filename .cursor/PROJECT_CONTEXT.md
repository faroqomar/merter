# Wholesale Catalog Automator Context

## Source Of Truth

- Primary product spec: `Plan.md`
- This file is a concise operating summary for AI tools.
- If `Plan.md` and this file disagree, update this file to match `Plan.md` before implementation continues.

## Purpose

- Build a personal automation system that watches Turkish wholesale Telegram channels, rewrites posts in the user's style, applies pricing, queues items for manual review, publishes approved posts, and sends a daily PDF catalog.
- The product is for a single operator on localhost, not a team SaaS.

## Success Criteria

- New source posts are caught within 15 minutes.
- Caption generation is consistent and includes the final sale price.
- Review and approval takes under 10 seconds per post.
- Telegram publishing completes within 5 seconds after approval.
- Daily catalog is generated and sent by 08:05 local time.
- All processed posts remain searchable in the dashboard history.

## Non-Goals

- No automatic posting without review.
- No cloud-hosted app runtime.
- No multi-user access.
- No mobile app.
- No WhatsApp Business integration in MVP.

## Planned Stack

- Python 3.11 for Telegram auth, scraping, posting, and PDF generation.
- Telethon for reading source channels and posting to target channels.
- N8N on localhost for schedules, webhook orchestration, retries, and API calls.
- Gemini 1.5 Flash API for caption rewriting.
- Convex for structured data, queries, mutations, and real-time dashboard data.
- Next.js 14 + Tailwind CSS for the dashboard.
- `fpdf2` plus Arabic-capable fonts for catalog PDFs.
- PM2 for long-running local services.

## Current Scaffold

- `scripts/` for `telethon_auth.py`, `telethon_scraper.py`, `telegram_post.py`, and `generate_pdf.py`
- `scripts/_shared/` for shared CLI, path, and structured-logging helpers used by the Python entrypoints
- `data/media/` for downloaded source images
- `data/catalogs/` for generated PDFs
- `data/fonts/` for Arabic-capable fonts
- `.local/telegram/` for untracked Telethon session stems
- `n8n/` for reserved workflow exports and boundary documentation
- `dashboard/convex/` for schema and server functions
- `dashboard/app/` for Next.js App Router pages
- `tests/` for scaffold and contract coverage
- `start.sh` for local preflight checks and startup guidance

## Current Implementation Status

- Phase 0 scaffold files now exist in the repo.
- `scripts/` contains placeholder entrypoints only; real Telethon, posting, and PDF logic is still deferred.
- `scripts/_shared/` is the current contract and helper layer for env names, paths, and structured logging.
- `dashboard/app/README.md`, `dashboard/convex/README.md`, and `n8n/README.md` are boundary placeholders, not live app or flow implementations.
- `tests/` currently cover env template completeness, contract registry basics, path helpers, structured logging helpers, and placeholder script boundary behavior.
- `start.sh` is preflight-only. It validates local tools, resolves a Python 3.11+ interpreter, checks the root `.env`, and enforces absolute `SCRIPTS_PATH` and `DATA_PATH`.

## Core Workflows

### Ingestion

- N8N Flow 1 runs every 15 minutes.
- It calls `telethon_scraper.py`, parses JSON output, generates a caption with Gemini, applies pricing, and writes a `pending_review` post to Convex.

### Review And Publish

- The dashboard review queue displays source content and generated content side by side.
- The user may edit caption and price before approval.
- Approval calls the N8N publish webhook.
- Publishing posts to Telegram first and optionally Facebook, then marks the post as `posted`.

### Daily Catalog

- N8N Flow 2 runs daily at 08:00.
- It fetches the prior 24 hours of uncatalogued posts, calls `generate_pdf.py`, sends the PDF to Telegram, and marks the posts as included.

## Invariants

- Manual approval is a hard gate. No config may bypass it for MVP.
- Deduplication uses `source_channel + source_message_id`.
- The Telegram account used for Telethon should be a dedicated secondary account.
- Telegram session files, API keys, page tokens, and Convex keys are sensitive and must never be committed.
- Telethon session stems resolve under `.local/telegram/` and remain untracked.
- Local file paths written into Convex must be stable and deterministic.
- Scripts consumed by N8N must keep stdout machine-readable and send operational logs to stderr.
- AI failure must not block ingestion; fallback is saving the original caption with an AI failure flag or equivalent status note.
- WhatsApp remains explicitly deferred until a later phase.

## Open Alignment Notes

- The canonical shared docs are intended to live under `.cursor/`, but the git migration away from the deleted root copies still needs to be finalized cleanly.
- `Plan.md` expects `DATA_PATH` in the N8N environment set. The current reserved contract still needs that alignment before Flow 2 work begins.
- `Plan.md` requires an `ai_failed: true` fallback path. Reserve that field explicitly before Convex schema and Flow 1 implementation start.
- Reserve Convex decline mutation logging before the `posts:decline` implementation lands so the decline path is observable at the data layer.
- On this workstation, operator examples should prefer the validated Python 3.11 command instead of assuming a bare `python` shim.

## Working Mode

- This repo is currently scaffold-first. Prefer creating implementation-ready structure and guardrails rather than assuming code already exists.
- Keep docs in English. Runtime behavior must still support Turkish source text and Arabic-facing captions and PDFs.
