# Phase 2 Implementation Plan

## Goal

Close Phase 2 with the first real N8N ingestion pipeline for the app:

- N8N runs locally at `localhost:5678` and survives restart under PM2
- Flow 1 is implemented as a repo-owned N8N workflow export
- Flow 1 runs every 15 minutes, calls the shipped scraper, applies pricing, and writes review-ready posts into Convex
- retries remain safe because Convex stays the canonical dedupe and state layer
- the Phase 2 data contract is stable enough for Phase 3 Gemini work and later dashboard pages without reworking the ingestion shape

Phase 2 does not ship dashboard UI, Flow 2 catalog automation, Flow 3 publish webhook behavior, `telegram_post.py`, `generate_pdf.py`, Facebook posting, or dashboard-managed flow CRUD.

## Sources Of Truth

- `.TODO/Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.cursor/DESIGN_SYSTEM.md`
- `.cursor/AGENTS.md`
- `.cursor/Agents/orchestrator.md`
- `.cursor/Agents/ScraperOps.md`
- `.cursor/Agents/FlowOps.md`
- `.cursor/Agents/ConvexOps.md`
- `.cursor/Agents/DashboardOps.md`
- `.cursor/Agents/Pixel.md`
- `.cursor/Agents/CaptionOps.md`
- `.cursor/Agents/CatalogOps.md`
- `.cursor/Agents/LocalOps.md`
- `n8n/README.md`
- `dashboard/convex/README.md`
- `scripts/_shared/contracts.py`

## Current Repo State

- Phase 1 is real in Python and Convex.
- `scripts/telethon_scraper.py` already emits deterministic JSON for source posts and performs best-effort precheck dedupe through `posts:existsBySourceMsgId`.
- `dashboard/convex/` already ships the Phase 1 schema plus:
  - `posts:create`
  - `posts:existsBySourceMsgId`
- `dashboard/app/` is still a placeholder. No Next.js routes or UI exist yet.
- `n8n/` now ships the committed Flow 1 workflow export at `n8n/flows/flow1_ingest_template.json`.
- `n8n/README.md` now documents Flow 1 import, env wiring, pricing fallback, and PM2-oriented recovery notes.
- tracked env templates now use placeholders instead of real-looking values.
- `scripts/telegram_post.py` and `scripts/generate_pdf.py` are still placeholders, so Flow 3 and Flow 2 must remain deferred.

Current sign-off blockers:

- a real operator workstation still needs to complete `scripts/telethon_auth.py` and prove one live source-channel ingest end to end
- duplicate safety, save-to-review behavior, and scheduled execution still need operator-local proof against a real Convex deployment
- `dashboard/app/` remains intentionally deferred until Phase 4 and later review/publish phases

## Orchestrated Scope

### Affected Subsystems

- local runtime and secrets handling
- Telethon scraper boundary consumed by N8N
- Flow 1 N8N workflow and workflow export format
- Convex ingestion contract for review-ready posts
- downstream dashboard data shape for Overview, Review, Posts, Channels, Catalogs, and Settings
- docs that describe workflow, env, and boundary behavior

### Specialist Ownership

- `@LocalOps`
  - own env naming, placeholder-safe templates, absolute paths, N8N startup, PM2 behavior, and local runbooks
- `@ScraperOps`
  - own the scraper CLI contract N8N consumes and confirm Phase 2 does not misuse Telethon auth or posting scripts
- `@FlowOps`
  - own Flow 1 trigger, node ordering, retry safety, per-channel workflow duplication, and webhook/flow boundary discipline
- `@ConvexOps`
  - own the `posts` write contract, dedupe boundary, and any minimal schema or function adjustments needed for Flow 1
- `@DashboardOps`
  - define which post fields must already exist so `/review`, `/posts`, and `/` can work later without data backfill
- `@Pixel`
  - confirm no UI code belongs in Phase 2, but preserve the future review-first operator data needs
- `@CaptionOps`
  - define the non-blocking AI fallback shape and keep pricing separate from future Gemini prompt logic
- `@CatalogOps`
  - confirm catalog generation stays deferred while preserving catalog-friendly path and record expectations

### Out Of Scope

- real Gemini API calls
- Next.js page bootstrapping
- publish webhook implementation
- Telegram or Facebook posting logic
- daily catalog generation or catalog record writes
- N8N REST API flow CRUD from the dashboard
- WhatsApp integration

## Phase Boundary

### Hard Gates To Close Phase 2

- N8N is installed, reachable, and PM2-managed
- one repo-owned Flow 1 template is committed under `n8n/flows/`
- one Flow 1 workflow executes end to end against a real source channel
- Flow 1 consumes scraper stdout as JSON only
- Flow 1 writes posts to Convex via `posts:create`
- duplicate runs do not create duplicate rows for the same `source_channel + source_message_id`
- saved rows are review-ready for later UI work:
  - `status = "pending_review"`
  - `generated_caption` exists
  - `my_price` exists
  - `pricing_formula` exists
  - `ai_failed` and `failure_reason` are present when Gemini is not yet in the path
- no Phase 2 path bypasses manual review or writes a publish state
- all env and workflow docs match the shipped implementation

### Explicit Carryover

- Phase 3 adds Gemini into the same Flow 1 shape without redesigning downstream writes
- Phase 4 and 5 build the dashboard shell and review queue against the Phase 2 post data
- Phase 5 and 8 implement publish-side mutations and posting behavior
- Phase 6 implements Flow 2 once `generate_pdf.py` and catalog mutations exist
- Phase 7 moves flow configuration from static N8N workflow config into dashboard-managed `flows` plus N8N API sync

## Dependency Order

Per `@Orchestrator`, keep the chain minimal and surface integration boundaries explicitly:

1. `@Planner`
   - lock Phase 2 scope to real repo state
2. `@LocalOps`
   - normalize env and secrets contracts before any workflow export becomes canonical
3. `@ScraperOps`
   - confirm the scraper CLI and JSON boundary Flow 1 must consume unchanged
4. `@FlowOps`
   - define Flow 1 nodes, per-channel config, retries, and export shape
5. `@ConvexOps`
   - verify the current schema and functions are sufficient, add only what Flow 1 truly needs
6. `@DashboardOps` + `@Pixel` + `@CaptionOps` + `@CatalogOps`
   - validate downstream app and phase boundaries without pulling later work into Phase 2
7. `@DocsKeeper`
   - update workflow, env, and boundary docs
8. `@ReleaseQA`
   - verify real-channel ingest, duplicate safety, and restart behavior

## Decision Set

1. Phase 2 implements only Flow 1 as a real workflow. Flow 2 and Flow 3 remain deferred.
2. Flow 1 is committed as a repo artifact, not left only in the local N8N UI.
3. The repo-owned workflow lives under `n8n/flows/`, with a stable filename such as `flow1_ingest_template.json`.
4. Phase 2 uses one manual workflow per source channel. It does not create or sync workflows from the `flows` table yet.
5. Per-channel workflow config is stored in the N8N template for now:
   - `source_channel`
   - `target_channel`
   - `category`
   - `pricing_type`
   - `pricing_value`
   - `facebook_enabled`
6. `flow_id` remains unset in Phase 2 because dashboard-managed flow records are not the source of truth yet.
7. Root defaults `DEFAULT_MARGIN` and `DEFAULT_MARGIN_TYPE` are fallback defaults only. Real Flow 1 runs should prefer explicit per-workflow pricing config when present.
8. Pricing is part of Phase 2, not Phase 3. `my_price` and `pricing_formula` must be computed before the Convex write.
9. Gemini is not in the Phase 2 execution path, but the fallback must match the app spec:
   - `generated_caption = original_caption`
   - `ai_failed = true`
   - `failure_reason = "phase_2_gemini_deferred"`
   - `status = "pending_review"`
10. AI failure or AI deferral must never block ingestion into review.
11. Convex remains the only authoritative dedupe layer. N8N branches on empty input, not on durable dedupe state.
12. Flow 1 must call the shipped scraper CLI unchanged. N8N adapts to the script contract, not the reverse.
13. Flow 1 must use a validated local Python 3.11+ command and absolute script/data paths from env.
14. `telethon_auth.py` is never called by N8N. `telegram_post.py` and `generate_pdf.py` are not touched in Phase 2 except to keep their boundaries documented as deferred.
15. Operator notifications are optional and non-blocking. A notification failure must not fail a successful ingest write.
16. Phase 2 lands no dashboard code, but it must preserve the future review queue requirements:
   - editable generated caption
   - editable final price
   - clear `ai_failed` warning state
   - clear `price_found` / `my_price = 0` path for manual correction before approval

## Interface Contract

### Scraper Boundary

Flow 1 consumes:

- `scripts/telethon_scraper.py --channel <value> --since 15m --output json`

The parsed record shape must remain exactly the reserved scraper contract:

- `source_message_id`
- `source_channel`
- `original_caption`
- `photo_paths`
- `photo_count`
- `original_price`
- `price_found`
- `original_currency`
- `scraped_at`

Scraper-side constraints inherited from `@ScraperOps`:

- no re-authentication during normal runs
- deterministic JSON stdout only
- preserve `source_channel + source_message_id` as the dedupe tuple
- keep the 15-minute schedule conservative enough to avoid Telegram abuse risk

### Flow 1 Workflow Shape

Required node order:

1. Schedule Trigger
   - every 15 minutes
2. Execute Command
   - run the scraper with the configured channel and `--output json`
3. Code node
   - parse `stdout` into one item per post
4. Empty-result guard
   - stop cleanly on `[]`
5. Per-item transform
   - apply pricing
   - apply the Phase 2 AI fallback fields
   - attach channel config fields
6. HTTP Request to Convex
   - call `posts:create`
7. Optional notification branch
   - disabled or non-blocking by default

Operational rules inherited from `@FlowOps`:

- one-post-at-a-time processing for visibility and retry safety
- explicit external payloads at every boundary
- no hidden publish side effects
- no `posted`, `approved`, or `declined` writes from Flow 1

### Convex Write Contract

Flow 1 writes through `posts:create` only.

Required Convex args passed or derived before insert:

- pass through from scraper:
  - `source_channel`
  - `source_message_id`
  - `photo_paths`
  - `photo_count`
  - `original_caption`
  - `original_price`
  - `price_found`
  - `original_currency`
  - `scraped_at`
- provided by workflow config:
  - `category`
  - `target_channel`
  - `facebook_enabled`
- derived in Flow 1:
  - `generated_caption`
  - `my_price`
  - `pricing_formula`
  - `status`
  - `ai_failed`
  - `failure_reason`

Intentionally omitted in Phase 2:

- `flow_id`

Convex constraints inherited from `@ConvexOps`:

- keep `source_channel + source_message_id` as the dedupe boundary
- keep status transitions explicit and auditable
- preserve stable local media paths already written by the scraper
- do not introduce speculative tables, queries, or status shortcuts

### Pricing Contract

Phase 2 supports the planned formula types:

- `fixed`
  - `my_price = original_price + pricing_value`
- `percentage`
  - `my_price = round(original_price * (1 + pricing_value / 100), 2)`
- `same`
  - `my_price = original_price`

Missing-price behavior must match the app:

- `original_price = 0`
- `price_found = false`
- `my_price = 0`
- `pricing_formula = "unpriced"`
- the item still enters `pending_review`
- later UI must surface a warning and require manual price entry before approval

### AI And Caption Contract

Per `@CaptionOps`, pricing remains separate from style generation.

Phase 2 fallback behavior:

- do not call Gemini yet
- persist `generated_caption = original_caption`
- persist `ai_failed = true`
- persist `failure_reason = "phase_2_gemini_deferred"`

Phase 3 insertion point is after scraper parse and before Convex save. The downstream payload shape must stay the same when Gemini is introduced.

### Dashboard And UI Downstream Contract

No `dashboard/app/` work lands in Phase 2, but the saved data must already support the real app:

- `/`
  - status counts
  - category counts
  - recent activity timestamps
- `/review`
  - source-vs-generated comparison
  - editable `generated_caption`
  - editable `my_price`
  - `ai_failed` warning banner
  - missing-price warning state
  - `target_channel` and `facebook_enabled`
- `/posts`
  - category, source, target, prices, status, created time, thumbnail
- `/channels`
  - later mapping from per-workflow config into `flows` records
- `/catalogs`
  - later stable access to `catalog_included` and catalog records
- `/settings`
  - later ownership of global defaults and connection status, not Phase 2 writes

Per `@Pixel`, this phase preserves the data needed for the future review-first UI and avoids premature token or component work.

### Catalog Boundary

Per `@CatalogOps`, Phase 2 does not touch Flow 2 or `generate_pdf.py`. The only requirement now is to avoid breaking the later catalog path and record model:

- keep stable local paths under `data/catalogs/`
- keep `catalog_included` untouched until real catalog generation exists

### Env And Local Runtime Contract

Tracked templates must contain names and placeholders only, never live values.

Root env remains the operator source of truth:

- `TELEGRAM_API_ID`
- `TELEGRAM_API_HASH`
- `TELEGRAM_SESSION_NAME`
- `TELEGRAM_BOT_TOKEN`
- `CONVEX_URL`
- `CONVEX_API_KEY`
- `GEMINI_API_KEY`
- `DEFAULT_MARGIN`
- `DEFAULT_MARGIN_TYPE`
- `SCRIPTS_PATH`
- `DATA_PATH`
- `N8N_PORT`
- optional:
  - `TELEGRAM_NOTIFY_CHAT_ID`
  - `FACEBOOK_PAGE_ID`
  - `FACEBOOK_PAGE_TOKEN`

Phase 2 N8N env mirror:

- required:
  - `CONVEX_URL`
  - `CONVEX_API_KEY`
  - `SCRIPTS_PATH`
  - `DATA_PATH`
  - `DEFAULT_MARGIN`
  - `DEFAULT_MARGIN_TYPE`
- reserved for later:
  - `GEMINI_API_KEY`
  - `TELEGRAM_BOT_TOKEN`
  - `FACEBOOK_PAGE_ID`
  - `FACEBOOK_PAGE_TOKEN`

## Ordered Work Plan

### Step 1: Normalize Env And Secrets Contracts

Owners: `@LocalOps`, `@DocsKeeper`

Deliver:

- replace tracked secret-like values in env templates with placeholders
- remove `MY_MARGIN` drift from `scripts/_shared/contracts.py`
- keep one consistent Phase 2 env naming set across:
  - `.env.example`
  - `dashboard/.env.local.example`
  - `start.sh`
  - `scripts/_shared/contracts.py`
  - `n8n/README.md`

Why first:

- no Phase 2 workflow export should be treated as canonical while env names and tracked secret hygiene are inconsistent

### Step 2: Make N8N A Real Local Service

Owner: `@LocalOps`

Deliver:

- verified N8N startup on `localhost:5678`
- PM2-managed N8N process
- import, activation, restart, and recovery runbook

Required checks:

- local account creation is documented
- restart under PM2 is tested once
- media and catalog directories are writable before workflow execution

### Step 3: Lock The Scraper Handoff

Owners: `@ScraperOps`, `@FlowOps`

Deliver:

- one documented command shape Flow 1 will use
- one documented JSON parse contract for N8N

Constraint:

- do not change the scraper CLI unless a blocker is proven

### Step 4: Build The Repo-Owned Flow 1 Template

Owner: `@FlowOps`

Deliver:

- `n8n/flows/flow1_ingest_template.json` or equivalent
- workflow import instructions in `n8n/README.md`
- one clear duplication pattern for additional source channels

Required behavior:

- schedule every 15 minutes
- parse scraper stdout only
- process one post at a time
- no publish side effects
- optional notification branch stays non-blocking

### Step 5: Define The Exact Post Transformation

Owners: `@FlowOps`, `@ConvexOps`, `@CaptionOps`

Deliver:

- one explicit Flow 1 mapping from scraper output plus workflow config into `posts:create`
- one explicit pricing formula encoding
- one explicit AI fallback shape

Required outputs written by Flow 1:

- `status = "pending_review"`
- `generated_caption`
- `my_price`
- `pricing_formula`
- `ai_failed`
- `failure_reason`

### Step 6: Keep Convex Minimal And App-Aligned

Owners: `@ConvexOps`, `@DashboardOps`

Deliver:

- confirmation that the Phase 1 schema and `posts:create` contract already support later Overview, Review, and Posts pages
- only minimal function, test, or docs changes if a real gap is found

Do not add in Phase 2:

- publish mutations
- review queries unless required by the workflow work itself
- `flows` CRUD as a substitute for the missing Phase 7 channels system

### Step 7: Document Failure Handling And Recovery

Owners: `@FlowOps`, `@LocalOps`, `@DocsKeeper`

Deliver:

- practical operator-facing recovery notes for:
  - Telethon session expiry
  - scraper command failure
  - malformed stdout
  - Convex outage
  - duplicate reruns
  - N8N restart recovery

### Step 8: Verify Against A Real Channel

Owners: `@ReleaseQA`, `@FlowOps`, `@LocalOps`

Deliver:

- one manual execution report using a widened window for proof
- one scheduled execution report using the production `15m` path
- one duplicate-run proof showing no duplicate Convex rows

## Failure And Fallback Rules

### Scraper Command Failure

- fail the workflow run
- do not attempt Convex writes
- surface the failure in N8N execution logs and boundary docs

### Empty Scraper Result

- exit cleanly with success
- do not create placeholder rows

### JSON Parse Failure

- fail immediately
- treat it as a hard contract break between N8N and Python

### Convex Failure

- fail the run
- do not invent alternate local storage
- if `posts:create` returns a deduped success, treat that as successful idempotent completion

### Price Not Found

- still save the post
- set `my_price = 0`
- set `pricing_formula = "unpriced"`
- rely on later review UI to block approval until the operator sets a real price

### AI Deferred Or Fails

- still save the post
- mark `ai_failed = true`
- preserve editability in the future review queue

## Verification Steps

### LocalOps Verification

- N8N responds at `http://localhost:5678`
- PM2 restart restores the N8N process
- tracked env templates contain placeholders, not live values
- `SCRIPTS_PATH` and `DATA_PATH` remain absolute and valid

### FlowOps Verification

- imported Flow 1 runs without ad hoc node edits
- scraper stdout parses cleanly in N8N
- empty runs no-op cleanly
- one-post-at-a-time processing behaves as expected

### Convex Verification

- rows are inserted through `posts:create`
- duplicate reruns dedupe on `source_channel + source_message_id`
- saved rows contain `pending_review`, pricing fields, and Phase 2 AI fallback markers

### App-Contract Verification

- the saved row contains what the future app needs:
  - source caption
  - generated caption
  - source price
  - final price
  - photo paths
  - warning fields for `ai_failed` and missing price
  - target channel and Facebook flag

## Docs To Update

Phase 2 work is not complete until these are aligned with the shipped behavior:

- `.TODO/PHASE_2_IMPLEMENTATION_PLAN.md`
- `.env.example`
- `dashboard/.env.local.example`
- `start.sh`
- `scripts/_shared/contracts.py`
- `n8n/README.md`
- `dashboard/convex/README.md` if Flow 1 requires any Convex-side contract clarification
- `.cursor/PROJECT_CONTEXT.md` only if the repo state changes from “N8N deferred” to real committed workflow exports or new runtime assumptions

## Exit Checklist

- [ ] tracked env templates use placeholders only
- [ ] Phase 2 env names are consistent across code and docs
- [ ] N8N is running locally and PM2-managed
- [ ] a repo-owned Flow 1 export is committed under `n8n/flows/`
- [ ] Flow 1 runs successfully against at least one real source channel
- [ ] Flow 1 writes `pending_review` rows through `posts:create`
- [ ] pricing fields are computed deterministically
- [ ] duplicate reruns are safe
- [ ] no publish or catalog work leaked into Phase 2
- [ ] workflow, env, and boundary docs match the shipped app state
