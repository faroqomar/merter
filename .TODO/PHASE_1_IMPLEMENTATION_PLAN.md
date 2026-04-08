# Phase 1 Implementation Plan

## Goal

Close Phase 1 with the first real ingestion foundation for the app:

- `telethon_auth.py` creates and reuses a valid local Telegram session
- `telethon_scraper.py` reads a real source channel, downloads source photos, and emits stable JSON
- `dashboard/convex/` is bootstrapped with the planned core schema plus the minimum functions needed to prove dedupe and storage contracts

Phase 1 ends at manual scraping plus Convex persistence readiness. It does not ship N8N flows, AI caption generation, publishing, dashboard pages, or PDF generation.

## Sources Of Truth Used

- `.TODO/Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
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

Repo-state note:

- The planner and agent docs refer to `Plan.md`, but the actual spec file present in this repo is `.TODO/Plan.md`. This plan is aligned to that current repo state.

## Current Repo State

- Phase 0 scaffold exists and the Phase 1 implementation pass has landed in code.
- `scripts/telethon_auth.py` and `scripts/telethon_scraper.py` are now real Phase 1 entrypoints.
- `scripts/_shared/` now contains path helpers, logging helpers, env loading, scraper normalization, and Convex helper code.
- `dashboard/convex/` is now a live Phase 1 Convex workspace; `dashboard/app/` is still reserved for later UI work.
- `n8n/` still contains boundary notes only because flows remain deferred to Phase 2.
- `requirements.txt`, `.env.example`, `dashboard/.env.local.example`, and `start.sh` already define the local scaffold contract.

## Orchestrated Scope

### Directly In Scope

- `@LocalOps`: local env readiness, absolute paths, preflight, session placement, localhost assumptions
- `@ScraperOps`: Telegram auth, scraper CLI, media download paths, machine-readable stdout, missing-price and missing-photo handling
- `@ConvexOps`: planned schema bootstrap, dedupe index, first mutation and helper query, stable data contracts

### Interface-Defining, But Not Implemented In Phase 1

- `@FlowOps`: confirms the scraper and Convex boundaries Phase 2 will consume
- `@CaptionOps`: confirms that Phase 1 must reserve AI-safe fields without introducing AI logic yet
- `@DashboardOps`: confirms which data contracts must already support future app routes
- `@Pixel`: confirms no UI implementation is needed yet, but future dashboard data should support the operator-first review model
- `@CatalogOps`: confirms catalog tables and path contracts should be reserved now, not implemented now

### Explicitly Out Of Scope In Phase 1

- N8N Flow 1, Flow 2, and Flow 3 implementation
- Gemini prompts, caption rewriting, and pricing application
- Telegram publish script implementation
- Next.js dashboard bootstrapping and page work
- PDF generation and catalog send flow
- Facebook integration

## Affected Subsystems

### Local Runtime

- root `.env`
- `start.sh`
- `.local/telegram/`
- `data/media/`

### Telegram Script Layer

- `scripts/telethon_auth.py`
- `scripts/telethon_scraper.py`
- `scripts/_shared/contracts.py`
- `scripts/_shared/paths.py`
- new shared helpers only if they reduce duplication in the live scripts

### Convex Data Layer

- `dashboard/package.json` and Convex bootstrap files
- `dashboard/convex/schema.ts`
- `dashboard/convex/posts.ts`
- `dashboard/convex/README.md`

### Docs And Contract Placeholders

- `.cursor/PROJECT_CONTEXT.md`
- `dashboard/convex/README.md`
- `dashboard/app/README.md`
- `n8n/README.md` only if a Phase 1 boundary clarification is needed

## Dependency Order

1. `@LocalOps`: confirm the actual Phase 1-ready local contract
2. `@ScraperOps`: replace `telethon_auth.py` with real interactive session auth
3. `@ScraperOps`: replace `telethon_scraper.py` with real manual scraping logic
4. `@ConvexOps`: bootstrap the real Convex workspace under `dashboard/`
5. `@ConvexOps`: add the planned `posts` schema, dedupe index, and first real functions
6. `@ScraperOps` + `@ConvexOps`: optionally add scraper-side dedupe prechecks without moving final dedupe responsibility out of Convex
7. `@FlowOps`, `@CaptionOps`, `@DashboardOps`, `@Pixel`, `@CatalogOps`: verify downstream interfaces only
8. `@DocsKeeper` + `@ReleaseQA`: update docs and verification notes after implementation

## Phase Boundary

### Hard Gates To Close Phase 1

- `telethon_auth.py` creates or reuses a session under `.local/telegram/`
- `telethon_scraper.py` can scrape at least one real joined source channel without re-authenticating
- scraped media lands under `data/media/<sanitized_channel>/<source_message_id>/`
- scraper stdout is valid JSON and contains the reserved source fields only
- the first Convex schema is deployed from `dashboard/`
- the `posts` table includes the `by_source_msg` dedupe index
- `posts:create` works and is idempotent on `source_channel + source_message_id`
- `posts:existsBySourceMsgId` works as a helper query
- no Phase 1 path can publish a post or bypass manual review

### Carryover To Phase 2 And Later

- Flow 1 schedule, retries, operator-visible failure wiring, and automatic insertion
- AI caption generation, price calculation, and `pending_review` as the normal happy-path ingestion state
- review queue UI, publish webhook, approve/decline actions, and status transitions beyond initial ingestion
- Telegram posting, Facebook posting, and publish audit metadata
- catalog generation, catalog records, and the catalogs UI

## Decisions

### LocalOps Decisions

1. Phase 1 keeps the existing root `.env` contract intact because `start.sh` already enforces it.
2. `SCRIPTS_PATH` and `DATA_PATH` remain absolute-path requirements.
3. Session files continue to live only under `.local/telegram/` and remain untracked.
4. `start.sh` stays preflight-only; it does not start services in Phase 1.

### ScraperOps Decisions

5. `telethon_auth.py` is interactive and local-only. It is never called by N8N.
6. `telethon_scraper.py` keeps the reserved public CLI:
   - `--channel`
   - `--since`
   - `--output`
7. `--since` supports `Nm` and `Nh` only.
8. Scraper stdout stays JSON-only in both `json` and `pretty` modes; logs go to stderr only.
9. Scraper output remains source-only data:
   - `source_message_id`
   - `source_channel`
   - `original_caption`
   - `photo_paths`
   - `photo_count`
   - `original_price`
   - `price_found`
   - `original_currency`
   - `scraped_at`
10. The scraper does not add downstream workflow fields such as:
   - `status`
   - `generated_caption`
   - `my_price`
   - `pricing_formula`
   - `flow_id`
   - `target_channel`
11. Only messages with downloadable photo media are included.
12. Album posts collapse into one record per `grouped_id`.
13. For albums, use the earliest message ID in the group as `source_message_id`.
14. Download photos in stable order to `data/media/<sanitized_channel>/<source_message_id>/photo_<n>.jpg`.
15. Missing price is non-fatal:
   - `original_price = 0`
   - `price_found = false`
   - `original_currency = "UNKNOWN"`
16. Re-authentication is never attempted from the scraper.

### ConvexOps Decisions

17. Phase 1 bootstraps the planned long-lived tables now:
   - `posts`
   - `flows`
   - `catalogs`
   - `settings`
18. The `posts` table must include the `by_source_msg` index in Phase 1.
19. `posts:create` is the final dedupe boundary and must be idempotent.
20. `posts:existsBySourceMsgId` is allowed as a helper query for manual verification and optional prefiltering.
21. `ai_failed` is reserved on `posts` now so Phase 3 does not need a schema rethink.
22. Decline logging contracts should be reserved now, but `posts:decline` itself is not a Phase 1 deliverable.

### Downstream Specialist Constraints

23. `@FlowOps`: Flow 1 must later treat scraper stdout as stable machine input and must rely on Convex idempotency for retry safety.
24. `@CaptionOps`: AI failure remains a future fallback path; Phase 1 only reserves the needed schema space.
25. `@DashboardOps`: future review, posts, channels, catalogs, and settings pages depend on stable table names, statuses, and path fields, but no route implementation belongs in Phase 1.
26. `@Pixel`: no design-token or page work belongs in Phase 1.
27. `@CatalogOps`: catalog tables and deterministic file path expectations are reserved only; no PDF code lands in this phase.

## Implementation Plan

### Step 1: Confirm Phase 1 Local Readiness

Owner: `@LocalOps`

Deliver:

- a real local `.env` that satisfies the current preflight contract
- confirmed absolute values for `SCRIPTS_PATH` and `DATA_PATH`
- confirmed access to at least one real source Telegram channel via the secondary account
- the validated Python 3.11+ command for this workstation

Why first:

- both auth and scraping depend on the exact local env and path contract already enforced by `start.sh`

### Step 2: Implement Real Telegram Auth

Owner: `@ScraperOps`

Deliver:

- a real `scripts/telethon_auth.py`
- Telethon login flow using the configured session stem under `.local/telegram/`
- safe handling for first login, existing session reuse, and 2FA

Required behavior:

- creates the session once
- reuses the session on later runs
- does not write session files into the repo root
- does not expose secrets in stdout or stderr

### Step 3: Implement Real Manual Scraping

Owner: `@ScraperOps`

Deliver:

- a real `scripts/telethon_scraper.py`
- parsing for `--since`
- channel fetch, message filtering, album grouping, media download, price extraction, and stable JSON output

Required behavior:

- includes only photo-bearing source posts
- skips unsupported media and text-only posts
- handles Turkish, Arabic, and USD-style price formats
- emits structured errors for invalid input and clean runtime failures for Telegram/API issues

### Step 4: Add Minimal Shared Helpers And Tests

Owners: `@ScraperOps`, `@LocalOps`

Deliver:

- only the shared helpers needed to keep the live scripts simple and testable
- automated tests for:
  - `--since` parsing
  - price extraction and currency mapping
  - album/message normalization helpers
  - deterministic media path generation

Constraint:

- do not hide core Telethon flow behind an overbuilt abstraction layer

### Step 5: Bootstrap Convex Under `dashboard/`

Owner: `@ConvexOps`

Deliver:

- minimal `dashboard/` package setup needed for Convex
- `dashboard/convex/schema.ts`
- generated Convex bootstrap files as needed

Required behavior:

- schema deploys successfully
- the planned table names match the app spec
- the schema already supports later review and catalog flows without temporary naming

### Step 6: Implement First Real Convex Functions

Owner: `@ConvexOps`

Deliver:

- `dashboard/convex/posts.ts`
- `posts:create`
- `posts:existsBySourceMsgId`

Required behavior:

- `posts:create` checks `by_source_msg` first
- duplicate inserts return a deduped result instead of creating multiple rows
- the stored record preserves stable media paths and source metadata
- the initial stored status remains phase-appropriate and does not imply publish readiness

### Step 7: Tighten The Flow 2+ Boundaries Without Implementing Them

Owners: `@FlowOps`, `@CaptionOps`, `@DashboardOps`, `@Pixel`, `@CatalogOps`

Deliver:

- a reviewed set of downstream assumptions only

Specifically:

- Flow 1 later consumes scraper JSON as-is
- AI later writes generated caption and pricing fields into the same `posts` model
- dashboard pages later consume the same tables and status model
- catalog records later use the same deterministic local path pattern

Constraint:

- no N8N JSON, webhook, Next.js route, Tailwind token, or PDF layout implementation lands in Phase 1

### Step 8: Sync Docs To Match The App

Owners: `@DocsKeeper`, `@LocalOps`, `@ConvexOps`

Deliver:

- `.cursor/PROJECT_CONTEXT.md` updated from scaffold-first wording to Phase 1 reality
- `dashboard/convex/README.md` updated from placeholder-only wording to live schema/function reality
- `scripts/_shared/contracts.py` updated if new runtime events or reserved log events are introduced
- `start.sh` next-step messaging updated if placeholder references become stale

## Interface Changes

### CLI Interfaces

#### `telethon_auth.py`

- no required flags
- interactive local-only auth script
- success means a valid reusable Telethon session exists

#### `telethon_scraper.py`

- `--channel` required
- `--since` optional, `15m` default
- `--output` optional, `json` default

Exit behavior:

- `0` on successful scrape, including zero matching posts
- `2` on invalid input or missing required local config
- `1` on unexpected runtime failure

### Data Interfaces

#### Scraper stdout shape

```json
[
  {
    "source_message_id": 12345,
    "source_channel": "@turkey_wholesale",
    "original_caption": "caption text",
    "photo_paths": ["/absolute/path/to/data/media/turkey_wholesale/12345/photo_1.jpg"],
    "photo_count": 1,
    "original_price": 25.0,
    "price_found": true,
    "original_currency": "USD",
    "scraped_at": 1712534400000
  }
]
```

#### Convex Phase 1 write boundary

- final dedupe key: `source_channel + source_message_id`
- first live mutation: `posts:create`
- helper query: `posts:existsBySourceMsgId`

### Path Interfaces

- session: `.local/telegram/<TELEGRAM_SESSION_NAME>.session`
- media: `data/media/<sanitized_channel>/<source_message_id>/photo_<n>.jpg`

### Reserved But Unchanged Interfaces

- Flow 3 publish webhook payload stays reserved for later phases
- dashboard routes stay reserved but unimplemented:
  - `/`
  - `/review`
  - `/posts`
  - `/channels`
  - `/catalogs`
  - `/settings`

## Failure Handling

| Area | Failure | Handling |
| --- | --- | --- |
| LocalOps | missing `.env` or invalid absolute paths | fail before auth or scraping starts |
| ScraperOps | missing or expired session | fail clearly; re-run `telethon_auth.py`; scraper never re-auths |
| ScraperOps | invalid `--since` | structured input error, exit `2` |
| ScraperOps | private/inaccessible channel | structured runtime failure with channel context in stderr |
| ScraperOps | Telegram flood wait | fail clearly in Phase 1; retries belong to Phase 2 orchestration |
| ScraperOps | no photos in a message | skip the message |
| ScraperOps | partial album download | keep the record only if at least one photo succeeds |
| ScraperOps | no price found | store `0`, `false`, and `UNKNOWN`; do not drop the record |
| ConvexOps | duplicate insert attempt | return deduped result, do not insert again |
| ConvexOps | helper query unavailable during scraper precheck | scraper may still emit the record; final dedupe remains `posts:create` |
| Cross-subsystem | temptation to publish directly during testing | blocked by phase scope; no publish path lands in Phase 1 |

## Verification Steps

### Local And Secrets Safety

- [ ] `start.sh` passes with the real local `.env`
- [ ] `.env`, `.local/telegram/`, and generated media remain ignored
- [ ] no secret-bearing files appear in `git status --short`

### Telegram Auth

- [ ] first run of `scripts/telethon_auth.py` creates a session under `.local/telegram/`
- [ ] second run reuses the existing authorized session cleanly
- [ ] no session file is created outside `.local/telegram/`

### Manual Scraping

- [ ] `scripts/telethon_scraper.py --channel=@real_source --since=24h --output=json` returns valid JSON
- [ ] at least one real source post produces downloaded media under the deterministic path
- [ ] at least one album-style post collapses into a single output record correctly
- [ ] `--output=pretty` still emits JSON only

### Convex

- [ ] the schema deploys from `dashboard/`
- [ ] the `posts` table includes `by_source_msg`
- [ ] `posts:existsBySourceMsgId` returns `false` before first insert and `true` after insert
- [ ] calling `posts:create` twice with the same source tuple stores only one row

### Manual Review Invariant

- [ ] no Phase 1 script publishes to Telegram or Facebook
- [ ] no status transition path skips ahead to `approved` or `posted`
- [ ] Phase 1 remains limited to auth, scrape, and storage-readiness work

## Docs That Must Be Updated When Implementation Lands

- `.cursor/PROJECT_CONTEXT.md`
- `dashboard/convex/README.md`
- `scripts/_shared/contracts.py`
- `start.sh` if next-step messaging changes
- `n8n/README.md` only if Phase 1 narrows or clarifies Flow 1 expectations

## Phase 1 Exit Summary

Phase 1 is complete when the app has a real local Telegram session, a real source scraper with stable output and deterministic media paths, and a real Convex schema plus deduped insert boundary that later phases can build on without redesign.
