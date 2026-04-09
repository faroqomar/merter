# Convex Dashboard Workspace

The repo now ships a real Convex workspace plus the first dashboard read layer for Phase 4.

Live tables:

- `posts`
- `flows`
- `catalogs`
- `settings`

Live functions:

- `posts:create`
- `posts:existsBySourceMsgId`
- `posts:getStats`
- `posts:getOverviewSeries`
- `posts:listRecentActivity`
- `flows:getActiveCount`

Schema notes:

- `posts` uses `source_channel + source_message_id` as the dedupe boundary.
- `source_channel` is expected to be a stable canonical source identity, not an arbitrary CLI token.
- `posts` includes `ai_failed` now so later AI fallback work does not require a schema reset.
- `posts:create` accepts only ingestion-safe create statuses: `scraped`, `processing`, and `pending_review`.
- Allowed foundational create-time transitions are limited to ingestion flow states such as `scraped -> processing -> pending_review`; later review and publish transitions remain reserved for later mutations and later phases.
- `posts` keeps future review and publish fields in place, but the shipped implementation still uses only the storage and dedupe boundary plus the Phase 4 read layer.
- `flows`, `catalogs`, and `settings` are present now so later phases can build on the same model without renaming.
- `posts:getOverviewSeries` now aligns its date windows to local day boundaries so the first bucket in each chart window is not undercounted.

Structured logging:

- `dashboard/convex/logging.js` emits the JSON log shape used by Convex reads and writes.
- `convex.posts.create.requested`
- `convex.posts.create.deduped`
- `convex.posts.create.succeeded`
- `convex.posts.create.failed`
- `convex.posts.existsBySourceMsgId.requested`
- `convex.posts.existsBySourceMsgId.succeeded`
- `convex.posts.existsBySourceMsgId.failed`
- `convex.posts.getStats.requested`
- `convex.posts.getStats.succeeded`
- `convex.posts.getStats.failed`
- `convex.posts.getOverviewSeries.requested`
- `convex.posts.getOverviewSeries.succeeded`
- `convex.posts.getOverviewSeries.failed`
- `convex.posts.listRecentActivity.requested`
- `convex.posts.listRecentActivity.succeeded`
- `convex.posts.listRecentActivity.failed`
- `convex.flows.getActiveCount.requested`
- `convex.flows.getActiveCount.succeeded`
- `convex.flows.getActiveCount.failed`

Convex AI files and agent workflow:

- Convex-managed AI files are now installed in `dashboard/`.
- Read `dashboard/AGENTS.md` and `dashboard/convex/_generated/ai/guidelines.md` before changing schema or functions.
- Refresh managed guidance with `npx convex ai-files install` or `npx convex ai-files update`.
- Refresh generated types and additive indexes after schema or function changes with `npx convex dev --once` from `dashboard/`.
- For remote/background agents, prefer bootstrapping from `dashboard/` with `CONVEX_AGENT_MODE=anonymous npx convex dev --once` after dependencies are installed.
- Convex MCP is available from `dashboard/` via `npx convex mcp start`.
- Example Claude registration on a machine with the `claude` CLI installed:
  - `claude mcp add-json convex '{"type":"stdio","command":"npx","args":["convex","mcp","start"]}'`
  - `claude mcp get convex`
- For project-scoped or alternate-deployment MCP sessions, prefer:
  - `npx convex mcp start --project-dir ./dashboard`
  - `npx convex mcp start --prod` only when production access is explicitly required and separately approved
- This workstation does not have the `claude` CLI installed, so the repo documents MCP startup and the operator must register the server in Claude locally if they use that client.

Current follow-up notes:

- `posts:markPosted`, `posts:decline`, `posts:updateContent`, `posts:markCatalogIncluded`, `posts:getPendingReview`, `posts:getAll`, and `posts:getByDateRange` remain reserved for later phases.
- The shipped Phase 3 Flow 1 template targets [`posts:create`](./posts.ts) as the automatic ingestion mutation and writes review-ready records with `status: "pending_review"`.
- In this README, `pricing fields` means the created record carries `original_price`, `original_currency`, `price_found`, `my_price`, and `pricing_formula`.
- In this README, `Phase 3 AI success markers` means `generated_caption` came from Gemini with `ai_failed = false`.
- In this README, `Phase 3 AI fallback markers` means `generated_caption = original_caption`, `ai_failed = true`, and `failure_reason` is an explicit runtime reason such as `price_missing_for_ai` or `gemini_http_error`.
- `posts:create` now returns `status`, `ai_failed`, and optional `failure_reason` in addition to `success`, `deduped`, and `post_id`, so N8N save-path logs can report the review state without re-fetching the row.
- Phase 4 overview reads depend on additive indexes only:
  - `posts.by_scraped_at`
  - `posts.by_status_and_created_at`
  - `posts.by_status_and_reviewed_at`
  - `flows.by_is_active`
- Dashboard review, publish, and catalog mutations still belong in later phases.
- Current dashboard tests now cover overview helper logic, log-shape behavior, system-status helpers, and local media path safety; live Convex acceptance is still follow-up work.
- Route-level dashboard smoke coverage and seeded Convex integration coverage are still follow-up work for later QA hardening.
