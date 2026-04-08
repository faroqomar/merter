# Phase 0 Implementation Plan

## Goal

Close Phase 0 with a safe, deterministic localhost scaffold for the Wholesale Catalog Automator. This phase does not build features. It locks the repo shape, secret handling, local runtime assumptions, and downstream interface reservations so Phase 1 can start without re-deciding fundamentals.

## Current Repo State

- The repo is scaffold-first and still contains planning artifacts only.
- Phase 0 scaffold files now exist under `scripts/`, `dashboard/`, `n8n/`, `tests/`, and the repo root.
- The Python entrypoints are still placeholders; they reserve CLI, stdout, stderr, and path contracts without shipping feature logic yet.
- Shared helpers exist under `scripts/_shared/` for structured logging, path resolution, and contract constants.
- `start.sh` exists as a preflight-only local runtime check.
- Placeholder docs exist under `dashboard/app/README.md`, `dashboard/convex/README.md`, and `n8n/README.md` to reserve subsystem boundaries.
- `Plan.md` is present at the repo root and remains the product spec.
- Shared context docs have been moved under `.cursor/`, while the root copies are currently deleted in Git:
  - `.cursor/AGENTS.md`
  - `.cursor/PROJECT_CONTEXT.md`
  - `.cursor/DESIGN_SYSTEM.md`
- That migration drift is a real Phase 0 task because the repo guidance still expects those docs to exist and be stable before implementation starts.

## Current Implementation Status

- Implemented in the repo:
  - `.gitignore`
  - `.env.example`
  - `dashboard/.env.local.example`
  - `requirements.txt`
  - `start.sh`
  - `.nvmrc`
  - `.python-version`
  - placeholder entrypoints under `scripts/`
  - shared helpers under `scripts/_shared/`
  - placeholder subsystem docs under `dashboard/` and `n8n/`
  - contract tests under `tests/`
- Verified in this session:
  - unit and contract tests pass
  - Python sources compile
  - `start.sh` passes shell syntax
  - invalid placeholder input returns structured failure output instead of tracebacks
  - preflight rejects relative `SCRIPTS_PATH` and `DATA_PATH`
  - preflight succeeds without a bare `python` command as long as a valid Python 3.11+ interpreter is available
- Still intentionally deferred:
  - live Telethon auth
  - live scraping and posting
  - real N8N flows
  - real Convex schema and functions
  - real Next.js dashboard pages
  - Gemini prompt implementation
  - actual PDF generation

## Plan.md Alignment Notes

- Aligned now:
  - local scaffold shape
  - secret-safe ignore rules
  - env template ownership
  - preflight toolchain checks
  - structured stdout and stderr contract for N8N-called scripts
  - reserved routes, tables, statuses, and webhook payload
- Still open:
  - commit the `.cursor` doc migration cleanly so the canonical shared docs are durable in git
  - add `DATA_PATH` to the reserved N8N environment contract to match `Plan.md`
  - reserve Convex decline mutation logging before `posts:decline` implementation
  - reserve the `ai_failed` fallback field before Flow 1 and Convex schema work
  - update operator-facing examples to prefer the validated Python 3.11 command on this workstation

## Affected Subsystems

### Directly Affected In Phase 0

- `LocalOps`: local env contracts, secret safety, folder creation, session storage, ports, PM2/N8N readiness, startup contract
- `ScraperOps`: reserved script filenames, Telethon session ownership, media path contract, CLI/stdout boundary rules
- `FlowOps`: reserved N8N schedules, webhook boundary, env subset, retry/idempotency expectations

### Reserved In Phase 0 For Later Phases

- `ConvexOps`: table names, statuses, dedupe boundary, function names, stable path fields
- `DashboardOps`: app routes and env ownership only, no Next.js implementation yet
- `Pixel`: design system becomes binding once dashboard code exists, no UI implementation in Phase 0
- `CaptionOps`: Gemini key, AI fallback rule, and pricing handoff reserved now
- `CatalogOps`: PDF output path, date window, and font readiness reserved now

## Dependency Order

1. `Planner`: confirm the true Phase 0 boundary from `Plan.md` and the current repo state
2. `LocalOps`: normalize docs, ignore rules, local folders, env templates, startup assumptions
3. `ScraperOps`: reserve script/session/media/logging contracts
4. `FlowOps`: reserve N8N schedules, webhook payloads, env usage, and retry rules
5. `ConvexOps`: reserve tables, statuses, dedupe index boundary, and function names
6. `DashboardOps` + `Pixel`: reserve routes and design-token source only
7. `CaptionOps` + `CatalogOps`: reserve AI and PDF prerequisites without implementing them
8. Final Phase 0 verification and docs alignment

## Phase Boundary

### Hard Gates To Close Phase 0

- Canonical shared-doc paths are normalized to `.cursor/...`
- Secret-safe ignore rules exist before any auth or runtime work
- The filesystem scaffold exists and is writable
- Tracked env templates exist with names only, never real secrets
- The Python dependency contract exists
- Local toolchain checks pass for Node, npm, Python, pip, Git, N8N, and PM2
- Required credentials exist locally for the immediate product critical path:
  - Convex project URL and deploy/API key
  - Gemini API key
  - Telegram secondary account
  - Telegram `api_id` and `api_hash`
  - Telegram bot token
- Deterministic script, webhook, and path contracts are reserved for downstream phases

### Explicit Carryover To Later Phases

- Running `telethon_auth.py` and creating a live session file
- Implementing `telethon_scraper.py`, `telegram_post.py`, and `generate_pdf.py`
- Bootstrapping the real Next.js app and Convex project files
- Building actual N8N workflows
- Implementing Gemini prompt content
- Implementing Convex schema, indexes, mutations, and queries
- Implementing dashboard pages and design tokens

### Deferred, Not Phase 0 Blockers

- Facebook Page token and publish verification
- `N8N_API_KEY` for the REST API used in Phase 7 flow management
- Telegram bot admin verification if the final posting channel is not ready yet
- Installing the final Arabic-capable font asset, as long as `data/fonts/` exists and the requirement is documented now

## Phase 0 Decisions

1. `Plan.md` stays at the repo root as the product spec.
2. `.cursor/AGENTS.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/DESIGN_SYSTEM.md` are the canonical shared-context docs going forward.
3. Phase 0 creates the real folder contract used by later phases:
   - `scripts/`
   - `data/media/`
   - `data/catalogs/`
   - `data/fonts/`
   - `n8n/`
   - `dashboard/`
   - `dashboard/convex/`
   - `dashboard/app/`
   - `.local/telegram/`
4. Telegram session files live under `.local/telegram/` and remain untracked. Use the existing `TELEGRAM_SESSION_NAME` env var as the path stem, for example `.local/telegram/wholesale_session`.
5. Real secrets stay local only. The repo tracks `.env.example` and `dashboard/.env.local.example`, never real `.env` files.
6. `requirements.txt` is added now with the pinned Python package set from `Plan.md`.
7. Only explicit localhost ports are reserved now:
   - dashboard: `3000`
   - N8N: `5678`
   Convex local tooling must not become a hardcoded app dependency.
8. `SCRIPTS_PATH` and `DATA_PATH` must be absolute paths in local env files because N8N and Python boundaries depend on them.
9. N8N-called scripts must reserve machine-readable stdout and keep operational logs on stderr. Human-readable mixed stdout is not allowed for those script boundaries.
10. Manual review remains a hard invariant. No Phase 0 config or scaffold may imply direct auto-publishing.
11. Dedupe remains reserved as `source_channel + source_message_id` across Telethon, N8N, Convex, and dashboard work.
12. `start.sh` is part of the local runtime contract in Phase 0. Its initial responsibility is preflight only: validate env presence, verify writable directories, and document startup order. It must not assume dashboard or Convex runtime code exists yet.

## Ordered Work Plan

### Step 1: Normalize Shared Sources Of Truth

Owner: `LocalOps`

Outputs:

- Canonical references to `.cursor/AGENTS.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/DESIGN_SYSTEM.md`
- No repo guidance pointing at deleted root copies

Checks:

- Search the repo for stale references to the deleted root copies of `AGENTS.md`, `PROJECT_CONTEXT.md`, and `DESIGN_SYSTEM.md`
- Confirm `Plan.md` remains the only root-level source-of-truth doc for product scope

### Step 2: Add Secret-Safe Ignore Rules Before Any Runtime Work

Owner: `LocalOps`

Outputs:

- `.gitignore` entries for:
  - `.env`
  - `dashboard/.env.local`
  - `.local/`
  - `*.session`
  - `*.session-journal`
  - `.venv/`
  - `node_modules/`
  - `.next/`
  - `.n8n/`
  - `data/media/**`
  - `data/catalogs/**`

Checks:

- `git check-ignore` confirms env files, session files, generated media, and generated PDFs are ignored

### Step 3: Create The Filesystem Scaffold

Owners: `LocalOps`, `ScraperOps`, `DashboardOps`, `CatalogOps`

Outputs:

- Reserved script files:
  - `scripts/telethon_auth.py`
  - `scripts/telethon_scraper.py`
  - `scripts/telegram_post.py`
  - `scripts/generate_pdf.py`
- Writable directories:
  - `data/media/`
  - `data/catalogs/`
  - `data/fonts/`
  - `.local/telegram/`
- App structure roots:
  - `n8n/`
  - `dashboard/`
  - `dashboard/convex/`
  - `dashboard/app/`

Checks:

- The folder tree matches the planned app shape
- Placeholder files do not contain feature logic yet

### Step 4: Lock The Dependency And Env Contracts

Owner: `LocalOps`

Outputs:

- `requirements.txt` with:
  - `telethon==1.36.0`
  - `fpdf2==2.8.1`
  - `pillow==10.3.0`
  - `python-dotenv==1.0.1`
  - `aiofiles==23.2.1`
- `.env.example`
- `dashboard/.env.local.example`
- `start.sh` plan or placeholder with preflight-only responsibility

Checks:

- Root env names are defined once for Python and local-ops consumers
- Dashboard env names are defined once for UI-only consumers
- No secret values are committed

### Step 5: Verify Local Tooling

Owner: `LocalOps`

Outputs:

- Verified availability of:
  - Node.js 20 LTS baseline, with 20+ accepted by preflight on newer local runtimes
  - npm
  - Python 3.11+
  - pip
  - Git
  - N8N
  - PM2

Checks:

- Version commands succeed
- Python dependencies install from `requirements.txt`

### Step 6: Provision Required Credentials

Owners: `LocalOps`, `ScraperOps`, `CaptionOps`

Outputs:

- Local-only values ready for root `.env`:
  - `CONVEX_URL`
  - `CONVEX_API_KEY`
  - `GEMINI_API_KEY`
  - `TELEGRAM_API_ID`
  - `TELEGRAM_API_HASH`
  - `TELEGRAM_SESSION_NAME`
  - `TELEGRAM_BOT_TOKEN`
  - `TELEGRAM_NOTIFY_CHAT_ID` if operator notifications are planned immediately

Checks:

- Convex project exists and is reachable from local setup
- Gemini key exists locally
- Telegram secondary account exists and can be used for auth in Phase 1
- Telegram bot token exists locally

### Step 7: Reserve Downstream Contracts Without Implementing Them

Owners: `ScraperOps`, `FlowOps`, `ConvexOps`, `DashboardOps`, `Pixel`, `CaptionOps`, `CatalogOps`

Outputs:

- Stable script contracts
- Stable N8N boundary contracts
- Stable Convex boundary reservations
- Stable dashboard route reservations
- Stable AI and catalog prerequisites

Checks:

- Every later phase can point back to a Phase 0 contract instead of inventing a new one

## Reserved Interfaces

### Environment Ownership

| Scope | Contract |
| --- | --- |
| Root `.env` | Canonical source for Python scripts, local paths, and local service settings |
| `dashboard/.env.local` | Canonical source for dashboard-only runtime values |
| N8N env | Mirror only values that flows need; do not duplicate unrelated root env vars |

### Root `.env` Variables

- Required now:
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
- Optional now, reserved for later:
  - `TELEGRAM_NOTIFY_CHAT_ID`
  - `FACEBOOK_PAGE_ID`
  - `FACEBOOK_PAGE_TOKEN`

### Dashboard `.env.local` Variables

- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK`
- `NEXT_PUBLIC_N8N_URL`
- `N8N_API_KEY` reserved for later, not a Phase 0 blocker

### Script Boundary Contracts

#### `scripts/telethon_auth.py`

- Local-only, interactive, never called by N8N
- Sole owner of creating or refreshing the Telethon session file
- Uses `TELEGRAM_SESSION_NAME` path stem under `.local/telegram/`

#### `scripts/telethon_scraper.py`

- Reserved arguments:
  - `--channel`
  - `--since`
  - `--output`
- Reserved behavior:
  - uses saved session only
  - downloads to `data/media/<channel>/<message_id>/`
  - emits JSON array on stdout when `--output=json`
  - emits logs on stderr only
- Reserved JSON fields:
  - `source_message_id`
  - `source_channel`
  - `original_caption`
  - `photo_paths`
  - `photo_count`
  - `original_price`
  - `price_found`
  - `original_currency`
  - `scraped_at`

#### `scripts/telegram_post.py`

- Reserved arguments:
  - `--channel`
  - `--caption`
  - `--photos`
- Reserved behavior:
  - single photo posts as one media item with caption
  - multi-photo posts as an album with caption on the first item
  - emits JSON result on stdout
  - emits logs on stderr only

#### `scripts/generate_pdf.py`

- Reserved arguments:
  - `--date`
  - `--data`
  - `--output`
- Reserved behavior:
  - writes `data/catalogs/catalog_YYYY-MM-DD.pdf`
  - uses an Arabic-capable font when available
  - emits machine-readable success/failure output on stdout
  - emits logs on stderr only

### N8N Boundary Contracts

#### Flow 1: Ingest Source Channel

- Schedule: every 15 minutes
- Execute:
  - `python $SCRIPTS_PATH/telethon_scraper.py --channel=<source> --since=15m --output=json`
- Rules:
  - writes reviewable state only
  - AI failure must not block insert into review
  - retries must not break dedupe

#### Flow 2: Daily Catalog

- Schedule: daily at 08:00 local time
- Executes `generate_pdf.py`
- Rules:
  - selects only the intended date window
  - includes only uncatalogued posts
  - marks records included only after file generation and send succeed

#### Flow 3: Publish On Approval

- Webhook path: `http://localhost:5678/webhook/publish-post`
- Reserved payload:
  - `post_id`
  - `target_channel`
  - `photo_paths`
  - `caption`
  - `my_price`
  - `facebook_enabled`
  - `flow_id`
- Rules:
  - publish to Telegram first
  - optional Facebook follows only if enabled
  - Convex is updated only after downstream publish attempts complete

### Convex Reservations

- Reserved tables:
  - `posts`
  - `flows`
  - `catalogs`
  - `settings`
- Reserved post statuses:
  - `scraped`
  - `processing`
  - `pending_review`
  - `approved`
  - `declined`
  - `posted`
  - `failed`
- Reserved dedupe boundary:
  - `source_channel + source_message_id`
- Reserved post functions:
  - `posts:create`
  - `posts:markPosted`
  - `posts:decline`
  - `posts:updateContent`
  - `posts:markCatalogIncluded`
  - `posts:getPendingReview`
  - `posts:getAll`
  - `posts:getByDateRange`
  - `posts:getStats`

### Dashboard And Design Reservations

- Reserved routes:
  - `/`
  - `/review`
  - `/posts`
  - `/channels`
  - `/catalogs`
  - `/settings`
- Reserved UI rule:
  - `.cursor/DESIGN_SYSTEM.md` becomes binding when Phase 4 starts
- Reserved implementation note:
  - shared CSS variables or Tailwind theme tokens will be the token source, not ad hoc page-level styles

### AI And Catalog Reservations

- Gemini remains a required dependency for the intended MVP flow
- AI failure must degrade to reviewable content, never block ingestion
- Pricing logic stays separate from caption style rules where possible
- `data/fonts/` must exist now even if the final font file lands later
- Catalog output stays under `data/catalogs/` with deterministic file naming

## Failure Handling

| Risk | Phase 0 handling |
| --- | --- |
| Shared-doc drift remains unresolved | Do not start implementation phases |
| Node, Python, N8N, or PM2 missing | Phase 0 stays open until local toolchain is fixed |
| Convex credentials missing | Phase 0 stays open because data-layer setup is on the critical path |
| Gemini key missing | Phase 0 stays open because the intended MVP flow includes AI captioning |
| Telegram API credentials missing | Phase 0 stays open because Phase 1 cannot start |
| Telegram bot admin not yet final | Record as carryover and verify before Phase 5 publish testing |
| Arabic font file not yet installed | Keep `data/fonts/` ready and track the asset as a Phase 6 prerequisite |
| Facebook token missing | Explicitly deferred, not a Phase 0 blocker |

## Verification Steps

### Repo Safety

- [ ] `.gitignore` protects local env files, session files, generated media, generated catalogs, and local runtime state
- [ ] `.env.example` contains names only
- [ ] `dashboard/.env.local.example` contains names only
- [ ] `.local/telegram/` is ignored

### Filesystem And Contracts

- [ ] `scripts/`, `data/media/`, `data/catalogs/`, `data/fonts/`, `.local/telegram/`, `dashboard/`, `dashboard/convex/`, and `dashboard/app/` exist
- [ ] Reserved script files exist
- [ ] `requirements.txt` exists with the pinned dependency set
- [ ] `start.sh` is defined as a preflight contract or placeholder

### Toolchain

- [ ] `node --version` shows Node 20.x
- [ ] `npm --version` succeeds
- [ ] `python --version` shows Python 3.11+
- [ ] `pip --version` succeeds
- [ ] `git --version` succeeds
- [ ] `n8n --version` succeeds
- [ ] `pm2 --version` succeeds

### Credentials

- [ ] Convex project exists and its URL/key are available locally
- [ ] Gemini key is available locally
- [ ] Telegram secondary account exists
- [ ] Telegram `api_id` and `api_hash` are available locally
- [ ] Telegram bot token is available locally
- [ ] Deferred credentials are clearly marked and not mistaken for Phase 0 blockers

### Invariants

- [ ] Manual review is still the only publish gate in MVP
- [ ] Dedupe remains `source_channel + source_message_id`
- [ ] Localhost and single-operator assumptions remain explicit

## Docs To Update

- `.cursor/AGENTS.md` if canonical doc paths or routing notes change
- `.cursor/PROJECT_CONTEXT.md` if session storage, env ownership, or local-runtime assumptions are formally adopted
- `.cursor/DESIGN_SYSTEM.md` only if dashboard setup assumptions change before UI work starts
- `Plan.md` only if Phase 0 scope itself changes, not just its execution detail

## Phase 1 Handoff

Phase 1 starts only after this plan is executed cleanly. The immediate next implementation work is:

1. Run `telethon_auth.py` to create the session under `.local/telegram/`
2. Implement `telethon_scraper.py` against the reserved CLI, path, and JSON contract
3. Initialize the real Convex workspace under `dashboard/convex/`
4. Keep all dashboard UI work deferred until Phase 4, with `.cursor/DESIGN_SYSTEM.md` enforced at that point
