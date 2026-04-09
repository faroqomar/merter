# Repo Agent Guide

## Source Of Truth

- Product specification in the current repo state: `.TODO/Plan.md`
- Condensed operating context: `.cursor/PROJECT_CONTEXT.md`
- UI and token guidance: `.cursor/DESIGN_SYSTEM.md`
- Convex workspace guidance when touching `dashboard/convex/`: `dashboard/AGENTS.md` and `dashboard/convex/_generated/ai/guidelines.md`
- If you change implementation direction, update `.cursor/PROJECT_CONTEXT.md` and any matching AI config in the same session.

## Default Working Assumptions

- This is a local-first personal tool, not a multi-tenant product.
- The repo may contain planning artifacts before code exists.
- Prefer scaffold-first execution: create the minimum correct structure for the next planned phase instead of assuming missing files.
- Keep manual review in the loop for every publish path in MVP.

## Task Routing

- `@Planner`: phase-aware plans, sequencing, dependency mapping, and scope control
- `@ScraperOps`: Telethon auth, scraping, posting scripts, CLI flags, JSON contracts, media path rules
- `@FlowOps`: N8N schedule flows, webhook payloads, retries, idempotency, and environment wiring
- `@ConvexOps`: schema design, indexes, queries, mutations, and dashboard-facing data contracts
- `@DashboardOps`: Next.js App Router pages, review queue UX, posts browser, channel manager, catalogs, settings
- `@Pixel`: design system owner for layout language, tokens, typography, charts, interaction polish, and UI consistency
- `@CaptionOps`: Gemini prompt design, caption style consistency, pricing handoff, and fallback behavior
- `@CatalogOps`: PDF generation, Arabic font handling, catalog storage, and daily catalog workflow
- `@LocalOps`: `.env`, PM2, `start.sh`, local ports, session files, and secrets hygiene
- `@ReleaseQA`: end-to-end verification across scripts, flows, dashboard, and approval-to-publish behavior
- `@DocsKeeper`: keep docs and AI config aligned with shipped behavior
- `@Orchestrator`: coordinate the above agents in the right order for multi-part work

## Implementation Order

1. Phase 0: environment setup, secrets shape, folders, local services
2. Phase 1: Telethon auth and scraping foundations
3. Phase 2: N8N ingestion pipeline and Convex persistence
4. Phase 3: Gemini prompt integration and AI fallback hardening on top of the Phase 2 pricing handoff in Flow 1 (`@CaptionOps` prompt rules inside N8N, persisted through Convex `posts:create`)
5. Phase 4: dashboard shell, overview, and real-time data wiring
6. Phase 5: review queue, edit, approve, decline, and publish webhook
7. Phase 6: daily PDF generation and catalog browser
8. Phase 7: flow management and settings
9. Phase 8: optional Facebook publish path
10. Phase 9 and 10: QA hardening, polish, and launch readiness

## Guardrails

- Never remove the manual approval step unless `.TODO/Plan.md` changes.
- Never store secrets or Telegram session files in tracked config.
- Never break dedupe semantics based on `source_channel + source_message_id`.
- Treat `source_channel` as a durable source identity in code and docs, not as an arbitrary CLI token.
- Treat N8N as orchestration, not the source of truth; Convex is the structured data layer.
- Keep localhost assumptions explicit. Do not invent production/cloud deployment requirements.
- Keep WhatsApp marked out of MVP scope unless the repo plan changes.
- Keep dashboard UI work aligned with `.cursor/DESIGN_SYSTEM.md` instead of inventing one-off styles page by page.

## Convex AI Workflow

- When editing `dashboard/convex/`, read `dashboard/AGENTS.md` and `dashboard/convex/_generated/ai/guidelines.md` first.
- Treat Convex AI files as managed by `npx convex ai-files install` or `npx convex ai-files update`; do not hand-edit generated guidance.
- Prefer Convex MCP for deployment-aware inspection when available. Start it from `dashboard/` with `npx convex mcp start`.
- Default MCP and CLI work to the development deployment. Production access stays opt-in and must be explicitly justified.
- For remote/background agents, prefer `CONVEX_AGENT_MODE=anonymous npx convex dev --once` from `dashboard/` after dependencies are installed.

## Required Cross-Checks

- If work changes stack or folder assumptions, update `.cursor/PROJECT_CONTEXT.md`.
- If work changes agent routing or repo operating rules, update this file.
- If work changes product behavior, verify it still matches `.TODO/Plan.md`.
- If work changes reserved interfaces, also update `dashboard/app/README.md`, `dashboard/convex/README.md`, `n8n/README.md`, and any matching contract tests in the same session.
- Keep the canonical `.cursor/*` docs tracked and current; do not rely on deleted root copies lingering in git state.
