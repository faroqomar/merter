# Phase 5 Implementation Plan

## Goal

Ship the first real review-and-publish workflow on top of the Phase 4 dashboard shell without leaking later-phase work:

- `/review` becomes the real operator workflow
- `scripts/telegram_post.py` becomes a real Telethon publisher
- Flow 3 publish webhook is committed under `n8n/flows/`
- Convex gains the review and publish lifecycle surface the app now needs
- `/posts` becomes a real history browser for the same lifecycle data

Manual review remains the only publish gate. Catalog generation, settings management, auth, and real Facebook posting remain out of scope.

## Current App Baseline

This plan is written against the current repo state, not the aspirational Phase 5 text in `.TODO/Plan.md`.

- Phase 4 already shipped a real Next.js 14 dashboard shell in `dashboard/`.
- `/review` and `/posts` exist only as Phase 5 placeholders.
- `dashboard/convex/schema.ts` already contains the post fields Phase 5 needs:
  - `status`
  - `generated_caption`
  - `my_price`
  - `telegram_message_id`
  - `posted_at`
  - `reviewed_at`
  - `caption_edited`
  - `price_edited`
  - `decline_reason`
  - `ai_failed`
  - `failure_reason`
- `dashboard/convex/posts.ts` still only exposes ingest and Phase 4 overview reads.
- `scripts/telegram_post.py` is still a stub.
- `n8n/README.md` still marks Flow 3 as deferred and there is no committed publish workflow JSON.
- Shared contracts already reserve:
  - publish webhook fields in `PUBLISH_WEBHOOK_FIELDS`
  - Phase 5 dashboard events
  - Phase 5 Convex mutation events
  - Phase 5 N8N publish events

Phase 5 therefore fills an integration gap across Python, N8N, Convex, and the dashboard. It does not need new product architecture.

## Affected Subsystems

### `@LocalOps`

Touched because Phase 5 adds the first real dashboard-to-N8N publish path and first real Telegram publish runtime.

Decisions:

- Keep localhost assumptions explicit:
  - dashboard on `http://localhost:3000`
  - N8N on `http://localhost:5678`
- Reuse the existing env surface instead of inventing new secrets:
  - root `.env`: `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `TELEGRAM_SESSION_NAME`, `CONVEX_URL`, `CONVEX_API_KEY`, `SCRIPTS_PATH`, `DATA_PATH`
  - dashboard `.env.local`: `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK`, `NEXT_PUBLIC_N8N_URL`, `NEXT_PUBLIC_CONVEX_URL`
- Preserve the documented N8N Python override pattern:
  - `$env.PYTHON_BIN || python3.11`
- No PM2 changes are required to ship Phase 5, but operator docs must keep startup order explicit.

Not owned in Phase 5:

- no changes to `start.sh` unless a concrete env mismatch appears during implementation
- no new local services

### `@ScraperOps`

Touched because `telegram_post.py` is the publish boundary Flow 3 depends on.

Decisions:

- Implement `scripts/telegram_post.py` in place; do not refactor auth or scraper flows just to unify helpers.
- Reuse the existing secondary Telethon session under `.local/telegram/`.
- Keep the CLI narrow and deterministic:
  - `--channel`
  - `--caption`
  - `--photos`
- Validate before attempting Telegram I/O:
  - `--photos` is a JSON array of strings
  - every path exists
  - every path resolves to a file
- Keep stdout machine-readable and stderr operational.
- Return the first Telegram message ID from the sent media group as `telegram_message_id`.

Required success shape:

```json
{
  "success": true,
  "channel": "@target_channel",
  "photo_count": 3,
  "telegram_message_id": 1234
}
```

Required failure shape:

```json
{
  "success": false,
  "error": "runtime_error",
  "reason": "..."
}
```

Not owned in Phase 5:

- no changes to `telethon_auth.py`
- no changes to `telethon_scraper.py`
- no dedupe contract changes

### `@FlowOps`

Touched because Phase 5 introduces the first review-triggered publish webhook.

Decisions:

- Add `n8n/flows/flow3_publish_template.json`.
- Do not modify Flow 1 while landing Flow 3.
- Keep Flow 3 as orchestration only. Convex remains the source of truth.
- Webhook path stays:
  - `POST /webhook/publish-post`
- Request payload stays aligned to `PUBLISH_WEBHOOK_FIELDS`:
  - `post_id`
  - `target_channel`
  - `photo_paths`
  - `caption`
  - `my_price`
  - `facebook_enabled`
  - `flow_id`

Required Flow 3 order:

1. `Webhook`
2. `Validate Payload`
3. `Log Triggered`
4. `Fetch Post From Convex`
5. `Already Posted?`
6. `Execute telegram_post.py`
7. `Telegram Success?`
8. `Facebook Deferred`
9. `Mark Posted In Convex`
10. `Respond To Webhook`

Idempotency and failure rules:

- If Convex says the post is already `posted`, return success and do not call Telegram again.
- If the row is not `pending_review` or `posted`, return a conflict response and do not publish.
- If `telegram_post.py` fails, do not mutate Convex state.
- If Telegram succeeds but `posts:markPosted` fails, return `partial_failure` with `telegram_message_id`.
- Do not enable broad N8N retries for Flow 3 because duplicate webhook attempts can duplicate Telegram posts.

Facebook rule:

- Preserve `facebook_enabled` in the payload.
- Return `facebook_status = "deferred"` in Phase 5.
- Do not make a real Graph API call before Phase 8.

### `@ConvexOps`

Touched because the app now needs explicit review and publish lifecycle functions instead of only ingest and overview reads.

Decisions:

- Keep status transitions explicit and auditable.
- Preserve `source_channel + source_message_id` as the dedupe boundary.
- Add only additive indexes that are justified by the review queue or posts browser.
- Follow `dashboard/AGENTS.md` and `dashboard/convex/_generated/ai/guidelines.md` before implementation.

Required public function surface:

- `posts:getPendingReview`
  - returns the selected pending item plus queue metadata
  - default order is oldest pending item first
  - optional `postId` argument allows `/review?post=<id>`
- `posts:getById`
  - returns one row for `/posts` detail and Flow 3 preflight
- `posts:getAll`
  - bounded, paginated history list for `/posts`
  - server-side filters:
    - `status`
    - `category`
    - `target_channel`
    - `date_from`
    - `date_to`
- `posts:updateContent`
  - allowed only from `pending_review`
  - updates `generated_caption`, `my_price`, `caption_edited`, `price_edited`, `updated_at`
- `posts:decline`
  - allowed only from `pending_review`
  - sets `status = "declined"`, `reviewed_at`, `decline_reason`, `updated_at`
- `posts:markPosted`
  - allowed from `pending_review`
  - idempotent success is allowed when already `posted`
  - sets `status = "posted"`, `telegram_message_id`, optional `facebook_post_id`, `posted_at`, `reviewed_at`, `updated_at`

Required index additions:

- `posts.by_target_channel_and_created_at`
- `posts.by_category_and_created_at`

Overview alignment decision:

- Phase 4 overview approval metrics should treat `posted` as the approved outcome.
- Do not introduce a fake `approved -> posted` state machine just to satisfy charts.
- `declined` remains the negative review outcome.

### `@DashboardOps`

Touched because Phase 5 is the first real operator workflow after the Phase 4 shell.

Decisions for `/review`:

- This is the priority route and lands before `/posts`.
- Build on the existing shell, providers, and primitives.
- Preserve the split between source and generated content.
- Use real backend mutations and the real publish webhook. No fake controls.

Required `/review` behavior:

- split-screen desktop layout
- source panel is read-only and visually muted
- generated panel is editable and visually stronger
- shared photo gallery ordering
- AI failure warning when `ai_failed = true`
- missing-price warning when `price_found = false` or `my_price <= 0`
- queue counter with current position and total pending count
- truthful empty state
- save, decline, and approve actions with clear in-flight feedback
- keyboard shortcuts:
  - `A` approve
  - `D` decline
  - `E` focus caption editor
  - `ArrowLeft` and `ArrowRight` navigate pending items
- shortcuts must not fire while focus is inside editable controls

Approve decision:

1. if edits are dirty, call `posts:updateContent`
2. POST to `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK`
3. disable review actions while publish is in flight
4. on success:
   - show success feedback
   - advance to the next pending item
5. on failure:
   - keep the same item loaded
   - show inline and toast feedback

Save decision:

- save without leaving the queue
- preserve current selection
- keep approve blocked only on invalid caption or price, not on unsaved edits

Decline decision:

- use an inline reason or lightweight confirmation
- do not pull in modal complexity unless implementation forces it
- advance to the next pending item on success

Decisions for `/posts`:

- Implement the route in Phase 5 because the placeholder already points there and the Convex lifecycle work makes it cheap enough to land now.
- Scope it to history and recovery, not bulk automation.

Required `/posts` behavior:

- paginated table, newest first
- filters:
  - status
  - category
  - target channel
  - date range
  - page-local text search
- detail view with photos, captions, status, and publish metadata
- row action to open a pending item in `/review`

Not in `/posts` for Phase 5:

- bulk approve
- bulk decline
- CSV export
- delete

### `@Pixel`

Touched because `/review` is the hero workflow and `/posts` must inherit the same design language as Phase 4.

Decisions:

- Follow `.cursor/DESIGN_SYSTEM.md` directly.
- Reuse existing shared primitives such as `Panel` and `StatusPill`.
- Add only the Phase 5 UI primitives the app actually needs:
  - review photo strip
  - AI warning banner
  - toast region
  - filter bar and compact table states
- Keep warm neutral backgrounds and strong panel borders from the Phase 4 shell.
- Make approve the clearest action and keep decline visibly separate.
- Preserve visible focus states and keyboard-first review behavior.

### `@CaptionOps`

Touched only as a dependency check, not as a feature owner.

Decisions:

- Do not change Gemini prompt text or Flow 1 prompt inputs in Phase 5.
- Preserve the Phase 3 fallback contract:
  - `generated_caption` stays editable
  - `ai_failed` drives the warning state
  - `failure_reason` remains available for explanation text
- Missing or zero price must block approve, not save.

### `@CatalogOps`

Touched only as a downstream compatibility check.

Decisions:

- Do not change `generate_pdf.py` or Flow 2.
- Preserve later catalog fields on posts:
  - `generated_caption`
  - `my_price`
  - `posted_at`
  - `catalog_included`
  - `catalog_date`

## Dependency Order

Per `@Orchestrator`, keep the handoff chain minimal and explicit:

1. `@Planner`
   - lock scope to review queue, Telegram publish, and posts history
2. `@LocalOps`
   - confirm env and localhost assumptions
3. `@ScraperOps`
   - implement `telegram_post.py`
4. `@ConvexOps`
   - add the review/publish schema access patterns and lifecycle functions
5. `@FlowOps`
   - commit Flow 3 against the finalized script and Convex contracts
6. `@DashboardOps`
   - implement `/review`
7. `@Pixel`
   - polish review interactions, warnings, and tables
8. `@DashboardOps`
   - implement `/posts`
9. `@CaptionOps`
   - verify review/edit expectations still match AI fallback behavior
10. `@CatalogOps`
   - verify Phase 5 does not break catalog selection assumptions
11. `@DocsKeeper`
   - update app, Convex, N8N, and context docs
12. `@ReleaseQA`
   - run end-to-end verification and boundary checks

## Interface Changes

### Python Script Boundary

Keep the existing CLI shape:

```bash
python scripts/telegram_post.py \
  --channel=@your_test_channel \
  --caption="Approved caption" \
  --photos='["/absolute/path/to/photo_1.jpg"]'
```

Phase 5 script rules:

- no new required CLI flags
- album order follows the input list order
- stdout returns one JSON object only
- stderr carries structured logs only

### Flow 3 Webhook Boundary

Request body:

```json
{
  "post_id": "post_123",
  "target_channel": "@my_channel",
  "photo_paths": ["/absolute/path/a.jpg", "/absolute/path/b.jpg"],
  "caption": "Approved caption",
  "my_price": 27,
  "facebook_enabled": false,
  "flow_id": "flow_123"
}
```

Success response:

```json
{
  "success": true,
  "post_id": "post_123",
  "status": "posted",
  "telegram_message_id": 1234,
  "facebook_status": "deferred"
}
```

Partial failure response:

```json
{
  "success": false,
  "error": "partial_failure",
  "post_id": "post_123",
  "telegram_message_id": 1234,
  "reason": "convex_mark_posted_failed"
}
```

### Convex Boundary

`dashboard/convex/posts.ts` becomes the Phase 5 review boundary.

Touched interfaces:

- queue query payload for `/review`
- detail query payload for `/posts` and Flow 3 preflight
- paginated list payload for `/posts`
- edit, decline, and mark-posted mutation args
- Phase 4 overview approval math

### Dashboard Boundary

Routes:

- `/review`
  - real split-screen review queue
  - supports `/review?post=<id>`
- `/posts`
  - real history browser with detail view

Files that become Phase 5-owned:

- `scripts/telegram_post.py`
- `n8n/flows/flow3_publish_template.json`
- `dashboard/app/review/page.tsx`
- `dashboard/app/posts/page.tsx`
- supporting components under `dashboard/components/`
- supporting helpers under `dashboard/lib/`
- `dashboard/convex/posts.ts`
- `dashboard/convex/schema.ts`

No new persistent data directory is required in Phase 5.

## Failure Handling

### Local Config

- Missing `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK` disables approve with a clear configuration state.
- Save and decline remain usable even if publish webhook config is missing.
- No browser path may expose root `.env` secrets or Telethon session details.

### Review Validation

- Approve is disabled when:
  - caption is empty after trim
  - `my_price <= 0`
  - a publish request is already in flight
- Save is allowed even for missing-price items because manual correction may happen incrementally.

### Telegram Publish Failures

- If `telegram_post.py` fails before Telegram accepts the media group, the post remains `pending_review`.
- The dashboard keeps the item loaded and shows the error.
- Flow 3 emits `n8n.flow3.publish.failed`.

### Partial Failures

- If Telegram succeeds but `posts:markPosted` fails:
  - Flow 3 returns `partial_failure`
  - response includes `telegram_message_id`
  - dashboard does not auto-advance
  - recovery is manual in Phase 5 and must be documented in `n8n/README.md`

### Convex Mutation Failures

- `posts:updateContent` failure preserves dirty edits in the UI.
- `posts:decline` failure leaves the item in queue.
- `posts:markPosted` must not silently swallow conflicts or missing rows.

## Verification Steps

### Automated

Run from repo root:

- `python -m unittest tests.test_contracts`
- `python -m unittest tests.test_script_contracts`
- `python -m unittest tests.test_n8n_flow_template`

Run from `dashboard/`:

- `npx convex dev --once`
- `npm test`
- `npm run lint`
- `npm run typecheck`
- `npm run build`

Coverage expectations:

- Python tests cover publish-script input and result shape
- N8N template tests cover Flow 3 node presence and payload contracts
- dashboard tests cover review helpers, posts filter logic, and new log-shape behavior
- Convex tests cover status transitions and any new helper logic

### Manual

- manually run `scripts/telegram_post.py` against a real Telegram test channel
- import `n8n/flows/flow3_publish_template.json` into local N8N
- set `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK` in `dashboard/.env.local`
- seed or confirm a `pending_review` row in Convex
- open `http://localhost:3000/review`
- edit caption and price, save, refresh, and confirm persistence
- decline a post and confirm it leaves the queue and becomes `declined`
- approve a post and confirm:
  - Telegram post is live
  - Convex row becomes `posted`
  - `telegram_message_id` is stored
  - next item loads automatically
- test an `ai_failed = true` row and confirm the warning banner appears
- test a `price_found = false` or `my_price = 0` row and confirm approve stays disabled until corrected
- simulate N8N or Telegram failure and confirm the row remains reviewable
- simulate partial failure and confirm the dashboard does not advance automatically
- open `/posts` and confirm filters, detail view, and review deep-linking work

### Scope Checks

- Flow 1 still writes only reviewable states
- no dashboard path bypasses the publish webhook for approve
- no real Facebook call is made
- no catalog generation behavior leaks into Phase 5
- dedupe semantics remain `source_channel + source_message_id`

## Docs That Must Be Updated

- `.TODO/Plan.md`
  - tighten the Phase 5 section so it matches the shipped repo contracts
- `.cursor/PROJECT_CONTEXT.md`
  - record that Phase 5 now owns the real review and Telegram publish path
- `dashboard/app/README.md`
  - replace the placeholder-only description for `/review` and `/posts`
- `dashboard/convex/README.md`
  - document new review and publish functions
- `n8n/README.md`
  - add Flow 3 import, env, and recovery notes

## Completion Checklist

- [ ] `scripts/telegram_post.py` publishes successfully through the existing Telethon session
- [ ] `n8n/flows/flow3_publish_template.json` exists and imports cleanly
- [ ] Flow 3 request and response payloads are documented and tested
- [ ] Convex exposes the Phase 5 review and publish lifecycle functions
- [ ] Phase 4 overview metrics now treat `posted` as the approved outcome
- [ ] `/review` is a real split-screen workflow with save, decline, and approve
- [ ] `/review` surfaces AI failure and missing-price states correctly
- [ ] `/posts` is a real history browser instead of a placeholder
- [ ] successful publish stores `telegram_message_id` and `posted_at`
- [ ] publish failure leaves the row reviewable
- [ ] partial publish failure is explicit and documented
- [ ] manual review remains the only publish gate
- [ ] docs and tests match the shipped Phase 5 behavior
