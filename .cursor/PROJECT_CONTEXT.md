# Wholesale Catalog Automator Context

## Source Of Truth

- Primary product spec in the current repo state: `.TODO/Plan.md`
- This file is a concise operating summary for AI tools.
- If `.TODO/Plan.md` and this file disagree, update this file to match `.TODO/Plan.md` before implementation continues.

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
- `.local/telegram/` for untracked Telethon session stems (base filenames without extensions)
- `n8n/` for reserved workflow exports and boundary documentation
- `dashboard/convex/` for schema and server functions
- `dashboard/convex/_generated/ai/guidelines.md` for Convex-managed implementation rules
- `dashboard/AGENTS.md` and `dashboard/CLAUDE.md` for Convex-managed AI hints in the dashboard workspace
- `dashboard/app/` for Next.js App Router pages
- `tests/` for scaffold and contract coverage
- `start.sh` for local preflight checks and startup guidance

## Current Implementation Status

- Phase 0 scaffold files now exist in the repo.
- `scripts/telethon_auth.py` now performs real interactive Telethon authentication against the local `.env` contract and reuses the saved session under `.local/telegram/`.
- `scripts/telethon_scraper.py` now performs real manual scraping for source photo posts, downloads media under `data/media/`, and emits machine-readable JSON on stdout.
- The scraper now normalizes durable `source_channel` values to canonical Telegram peer ID strings before using them for media paths, dedupe, and Convex persistence. In practice this means values like `-1001234567890` for a channel or supergroup and `123456789` for a direct user/chat; operator-supplied usernames such as `@source_channel` are resolved to these numeric IDs and are not stored as the durable key.
- The scraper now performs a fast best-effort Convex dedupe precheck by calling `posts:existsBySourceMsgId`. If the precheck reports a duplicate, the scraper skips further work for that source message. If the precheck is skipped or fails, the scraper continues normal processing, logs the failure via `python.telethon_scraper.dedupe_check_failed`, and should surface the same condition in metrics with a counter such as `scraper.dedupe.precheck.failed`; only the authoritative dedupe at `posts:create` guarantees duplicate prevention.
- `telegram_post.py` and `generate_pdf.py` remain placeholder entrypoints; publish and catalog logic are still deferred.
- `scripts/_shared/` now contains shared env loading, price extraction, `--since` parsing, path helpers, and structured logging helpers used by the live Python entrypoints.
- `dashboard/convex/` now contains a real Phase 1 Convex schema plus `posts:create` and `posts:existsBySourceMsgId`.
- Convex AI files are now installed in `dashboard/`, so Convex work should reference the generated guidance file before changing schema or functions.
- `posts:create` is intentionally restricted to ingestion-safe create statuses (`scraped`, `processing`, `pending_review`) so Phase 1 storage cannot bypass manual review. Invalid `status` values are rejected with a mutation validation error; there is no coercion from review or publish states back into the allowed ingestion set.
- `dashboard/app/README.md` and `n8n/README.md` remain boundary placeholders because dashboard UI and N8N flows are still deferred.
- `tests/` now cover env templates, shared contracts, path helpers, structured logging helpers, scraper utility logic, and Python script boundary behavior.
- `start.sh` is preflight-only. It validates local tools, resolves a Python 3.11+ interpreter, checks the root `.env`, and enforces absolute `SCRIPTS_PATH` and `DATA_PATH`.

## Current Acceptance State

- Repo-side Phase 1 code, unit tests, and static checks are in place.
- Local acceptance is still pending until a workstation provides:
  - a real root `.env`
  - a live Telegram secondary-account session
  - at least one joined source channel for scraping
  - a linked Convex development deployment
- Safari and iPhone Simulator validation remain deferred because no real dashboard UI exists yet.
- Convex MCP (Model Context Protocol) is locally available through `npx convex mcp start` from `dashboard/`, but this workstation does not have the `claude` CLI installed, so MCP client registration still has to happen on the operator machine.
- A linked Convex development deployment means the dashboard workspace is pointed at a real Convex dev project through the CLI or matching credentials in the local env. In this repo that normally means running `npx convex dev --configure=existing ...` from `dashboard/` or setting `CONVEX_URL` and `CONVEX_API_KEY` in the root `.env` so script-side HTTP calls can reach the intended dev deployment.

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
- In the current Phase 1 implementation, `source_channel` is a canonical Telegram peer ID string such as `-1001234567890` for a channel or `123456789` for a user/chat, so the dedupe key stays stable across different CLI channel forms and never persists the operator's raw `@username` input.
- The Telegram account used for Telethon should be a dedicated secondary account.
- Telegram session files, API keys, page tokens, and Convex keys are sensitive and must never be committed.
- Telethon session stems (base filenames without extensions) resolve under `.local/telegram/` and remain untracked.
- Telethon sessions can expire or become invalid after account, device, or network changes. The operational recovery path is to re-run the authentication flow, watch `.local/telegram/` for the current session files, and treat repeated auth failures as a signal to rotate or refresh the local session.
- Local file paths written into Convex must be stable and deterministic.
- Scripts consumed by N8N must keep stdout machine-readable and send operational logs to stderr.
- AI failure must not block ingestion; fallback is saving the original caption with an AI failure flag or equivalent status note.
- WhatsApp remains explicitly deferred until a later phase.

## Open Alignment Notes

- The canonical shared docs are intended to live under `.cursor/`, but the git migration away from the deleted root copies still needs to be finalized cleanly.
- `.TODO/Plan.md` still describes username-style `source_channel` examples and a current-directory Telethon session file; the shipped Phase 1 code now uses canonical source IDs and `.local/telegram/`.
- `start.sh` currently enforces some later-phase env and tool requirements as part of one shared local preflight, so operator setup guidance should stay explicit about that until preflight becomes phase-aware.
- On this workstation, operator examples should prefer the validated Python 3.11 command instead of assuming a bare `python` shim.
- The repo now relies on Convex-managed AI files inside `dashboard/`; if those files drift or go stale, refresh them with `npx convex ai-files update`.

## Convex Agent Notes

- Use `CONVEX_AGENT_MODE=anonymous npx convex dev --once` from `dashboard/` for local, ephemeral development and testing when you need a short-lived anonymous Convex session without relying on a persistent authenticated workstation deployment.
- Use `npx convex mcp start` from `dashboard/` for a longer-running MCP control plane, especially for background or remote agents that need deployment-aware tooling across repeated calls.
- `project-scoped flags` means CLI flags such as `--project-dir`, `--prod`, or explicit deployment selectors that target a specific Convex project or deployment and are required when the environment is non-default, multi-project, or not tied to the current working directory.
- Production deployment access for Convex MCP remains opt-in and should stay disabled unless a task explicitly requires it.

## Working Mode

- This repo is currently scaffold-first. Prefer creating implementation-ready structure and guardrails rather than assuming code already exists.
- Keep docs in English. Runtime behavior must still support Turkish source text and Arabic-facing captions and PDFs.
