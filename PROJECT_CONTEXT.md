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

## Planned Folder Shape

- `scripts/` for `telethon_auth.py`, `telethon_scraper.py`, `telegram_post.py`, and `generate_pdf.py`
- `data/media/` for downloaded source images
- `data/catalogs/` for generated PDFs
- `data/fonts/` for Arabic-capable fonts
- `dashboard/convex/` for schema and server functions
- `dashboard/app/` for Next.js App Router pages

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
- Local file paths written into Convex must be stable and deterministic.
- AI failure must not block ingestion; fallback is saving the original caption with an AI failure flag or equivalent status note.
- WhatsApp remains explicitly deferred until a later phase.

## Working Mode

- This repo is currently scaffold-first. Prefer creating implementation-ready structure and guardrails rather than assuming code already exists.
- Keep docs in English. Runtime behavior must still support Turkish source text and Arabic-facing captions and PDFs.
