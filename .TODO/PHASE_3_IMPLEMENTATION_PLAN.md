# Phase 3 Implementation Summary

## Status

- Repo-side implementation is complete.
- Remaining work is operator-local acceptance with a real `.env`, N8N instance, Telegram session, Gemini key, and Convex deployment.

## Goal

Phase 3 shipped real Gemini caption generation inside the existing Phase 2 Flow 1 ingestion path without changing the app's core invariants:

- pricing stays in Flow 1 before AI
- ingestion still ends in `pending_review`
- AI failure never blocks review intake
- manual approval remains the only publish gate

Phase 3 is an N8N plus prompt-quality phase. It does not ship dashboard pages, publish actions, PDF generation, Facebook posting, or flow-management UI.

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
- `dashboard/app/README.md`
- `scripts/_shared/contracts.py`

## Current Baseline

- Phase 1 and Phase 2 are already implemented.
- `scripts/telethon_scraper.py` is live and its JSON contract is already consumed by Flow 1.
- `n8n/flows/flow1_ingest_template.json` now:
  - runs every 15 minutes
  - calls the scraper
  - computes `my_price` and `pricing_formula`
  - writes review-ready posts through `posts:create`
  - calls Gemini for AI-eligible posts and falls back safely when AI is skipped or fails
- Convex already stores the fields Phase 3 needs:
  - `generated_caption`
  - `my_price`
  - `ai_failed`
  - `failure_reason`
- There is still no real dashboard UI, so Phase 3 must preserve the future review contract without pulling UI work forward.

## Affected Subsystems

- local env and operator setup
- Flow 1 N8N workflow JSON
- Gemini prompt construction and fallback handling
- Convex ingestion payload shape
- future dashboard review data contract
- docs and contract tests tied to Flow 1

## Dependency Order

Per `@Orchestrator`, keep the handoff chain minimal:

1. `@Planner`
   - lock scope to the shipped Phase 2 baseline
2. `@LocalOps`
   - confirm local AI readiness and secrets handling
3. `@CaptionOps`
   - define prompt inputs, formatting rules, and fallback taxonomy
4. `@FlowOps`
   - implement the new Flow 1 node order and non-blocking fallback path
5. `@ConvexOps`
   - confirm the existing schema and mutation contract are sufficient
6. `@DashboardOps` + `@Pixel`
   - validate downstream review-queue implications only
7. `@DocsKeeper`
   - update docs and tests in the same session
8. `@ReleaseQA`
   - verify operator-local success, fallback, and dedupe behavior

## Specialist Decisions

### `@LocalOps`

- No new env vars are introduced in Phase 3.
- Reuse the existing env contract:
  - `GEMINI_API_KEY`
  - `CONVEX_URL`
  - `CONVEX_API_KEY`
  - `DEFAULT_MARGIN`
  - `DEFAULT_MARGIN_TYPE`
  - `SCRIPTS_PATH`
  - `DATA_PATH`
- Secrets stay in the untracked root `.env`. No workflow export may embed real keys.
- Operator must prove Gemini connectivity with the manual `curl` check from `.TODO/Plan.md` before Flow 1 changes are considered locally ready.

### `@ScraperOps`

- No scraper or Telethon auth code changes belong in Phase 3.
- The scraper CLI contract stays unchanged:
  - `--channel`
  - `--since`
  - `--output json`
- `source_channel + source_message_id` remains the dedupe tuple.
- Flow 1 adapts to scraper output; the scraper is not reshaped for Gemini.

### `@FlowOps`

- Phase 3 changes only the repo-owned Flow 1 template under `n8n/flows/`.
- Flow 1 still writes only reviewable state through `posts:create`.
- Pricing remains in the existing review-payload build step and must not be duplicated after the Gemini call.
- The workflow must make AI success and AI fallback explicit and observable.

Recommended Flow 1 order:

1. `Schedule Trigger`
2. `Execute Scraper`
3. `Parse Scraper Stdout`
4. `No Posts?`
5. `Split In Batches`
6. `Build Review Payload`
7. `Build AI Prompt`
8. `AI Eligible?`
9. `Gemini Request`
10. `Normalize Gemini Result`
11. `Save To Convex`
12. `Log Saved To Review`

### `@CaptionOps`

- Prompt inputs are:
  - `category`
  - `my_price`
  - normalized `original_caption`
  - optional `ai_style_prompt`
- Arabic remains the default output language.
- Captions must:
  - stay short
  - include the final resale price
  - follow the configured CTA ending
  - remain editable before publish
- Keep pricing logic separate from style instructions.
- Normalize whitespace and truncate source caption input to 2000 characters before the Gemini call.

Fallback reasons in Phase 3:

- `price_missing_for_ai`
- `empty_original_caption`
- `gemini_http_error`
- `gemini_invalid_response`
- `gemini_empty_output`

### `@ConvexOps`

- No schema migration is required for Phase 3.
- `posts:create` remains the only Flow 1 write path.
- Success payload requirements:
  - `generated_caption` from Gemini
  - `my_price` from the pre-AI pricing step
  - `ai_failed = false`
  - `failure_reason` omitted
  - `status = "pending_review"`
- Fallback payload requirements:
  - `generated_caption = original_caption`
  - `ai_failed = true`
  - `failure_reason` set
  - `status = "pending_review"`

### `@DashboardOps`

- No Next.js page code lands in Phase 3.
- Phase 3 must preserve the later review-page data needs:
  - editable generated caption
  - editable final price
  - reliable AI warning state
  - no hidden publish-side transitions

### `@Pixel`

- No design-token or component code lands in Phase 3.
- The Phase 3 data contract must still support the intended review UX:
  - clear source-versus-generated contrast
  - visible AI failure warnings
  - no dependence on raw peer IDs as final operator labels

### `@CatalogOps`

- No PDF code or catalog workflow changes land in Phase 3.
- Phase 3 must not break later catalog use of:
  - `generated_caption`
  - `my_price`
  - mixed-language text handling

## Interface Changes

### Flow 1 Config

Keep the current workflow config and add one optional Phase 3 field:

- `ai_style_prompt`

This remains workflow-local only. It does not activate dashboard-managed flow configuration yet.

### Prompt Builder

Derived fields added inside Flow 1:

- `normalized_original_caption`
- `ai_prompt_text`
- `ai_eligible`
- `failure_reason` for pre-request skips

### Gemini Request

Use the planned model and explicit env wiring:

- `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={{$env.GEMINI_API_KEY}}`

Request contract:

- `contents[0].parts[0].text = ai_prompt_text`
- `generationConfig.temperature = 0.7`
- `generationConfig.maxOutputTokens = 300`
- `generationConfig.topP = 0.9`

Response contract:

- read the first candidate text from `candidates[0].content.parts[0].text`
- trim it
- treat missing or empty text as fallback, not success

Operational behavior in the committed template:

- the Gemini HTTP node uses an explicit `30000` ms timeout
- `onError = continueRegularOutput` stays enabled so the workflow can normalize request failures into review-safe fallback rows
- transient network errors, 5xx responses, and 429 responses are normalized to `gemini_http_error`
- the committed template does not enable node-level retries, because the current single-attempt-plus-fallback behavior is intentional and N8N retry settings do not combine cleanly with this node's continue-on-error path

## Hard Gates

Phase 3 is complete only when all are true:

- the committed Flow 1 template calls Gemini for AI-eligible items
- pricing still happens before AI and is unchanged semantically
- successful AI writes save a real generated caption with `ai_failed = false`
- skipped or failed AI writes still save safely with explicit `failure_reason`
- unpriced posts do not produce fake price-bearing AI captions
- Flow 1 still never writes `approved`, `declined`, `posted`, or other publish-side states
- docs and tests match the shipped behavior

## Implemented Workstreams

### Step 1: Local Readiness Was Confirmed

Owner: `@LocalOps`

Delivered:

- operator-local Gemini key present in `.env`
- manual Gemini `curl` succeeds
- no new env names or local ports are needed

### Step 2: The Prompt Layer Was Defined

Owner: `@CaptionOps`

Delivered:

- base prompt composition
- category-specific additions
- optional `ai_style_prompt` merge behavior
- sanitization and truncation rules
- fallback taxonomy

### Step 3: Flow 1 Was Updated

Owner: `@FlowOps`

Delivered:

- revised `n8n/flows/flow1_ingest_template.json`
- explicit AI-eligibility branch
- Gemini request node
- response normalization node
- non-blocking fallback normalization

Rules:

- ineligible posts skip Gemini and go straight to fallback save
- Gemini request or parsing failures normalize to fallback instead of dropping the item
- the Gemini request stays bounded by a 30-second timeout and degrades to fallback on timeout, 429, network, or 5xx failure
- save path remains a single `posts:create` call

### Step 4: The Convex Contract Was Reconfirmed

Owner: `@ConvexOps`

Delivered:

- confirmation that no schema or mutation expansion is needed
- test adjustments only if contract expectations changed

### Step 5: The Future Review UX Contract Was Protected

Owner: `@DashboardOps` + `@Pixel`

Delivered:

- confirm the saved payload can support:
  - AI warning banner
  - caption edit
  - price edit
  - source-versus-generated comparison
- record the follow-up that review screens need human-friendly source labels later

### Step 6: Docs And Tests Were Updated

Owner: `@DocsKeeper`

Delivered:

- `tests/test_n8n_flow_template.py`
- `n8n/README.md`
- `dashboard/convex/README.md`
- `dashboard/app/README.md`
- `.cursor/PROJECT_CONTEXT.md` once Phase 3 ships

## Verification

### Functional

1. Manual Gemini API `curl` succeeds.
2. Manual Flow 1 run against one real source channel succeeds.
3. AI success row in Convex shows:
   - `generated_caption != original_caption`
   - `ai_failed = false`
   - omitted `failure_reason`
4. AI fallback row in Convex shows:
   - `generated_caption = original_caption`
   - `ai_failed = true`
   - concrete `failure_reason`
5. Unpriced row shows:
   - `my_price = 0`
   - `pricing_formula = "unpriced"`
   - `failure_reason = "price_missing_for_ai"`
6. Re-running the same scrape window remains idempotent through Convex dedupe.

### Logging

1. `n8n.flow1.ingest.triggered` still emits.
2. `n8n.flow1.ingest.ai_fallback` emits real runtime reasons.
3. `n8n.flow1.ingest.saved_to_review` emits for both success and fallback paths.
4. `convex.posts.create.*` still distinguishes inserted versus deduped rows.

### Safety

1. No real secrets appear in tracked files.
2. `.env.example` remains placeholder-only.
3. The workflow export contains no embedded operator-specific secret values.

## Missing Follow-Up Tasks After Phase 3

- Add a dedicated `n8n.flow1.ingest.failed` failure branch if stronger workflow-level observability is needed.
- Introduce human-friendly source and target display labels before the review UI is considered complete.
- Move prompt customization from workflow-local config into real dashboard-managed flow/settings UI in later phases.
- If later production needs justify retry/backoff, implement a dedicated Gemini retry branch that can respect 429 throttling instead of relying on the current single-attempt fallback.

## Docs To Update When Phase 3 Ships

- `.cursor/PROJECT_CONTEXT.md`
- `n8n/README.md`
- `dashboard/convex/README.md`
- `dashboard/app/README.md`
- `tests/test_n8n_flow_template.py`

## Sign-Off

Phase 3 is a narrow evolution of the existing ingestion pipeline, not a redesign. The correct implementation is:

- keep scraper, pricing, and Convex boundaries stable
- add one explicit prompt-and-Gemini layer in Flow 1
- make fallback reasons concrete
- leave dashboard, publishing, and catalog work to their planned later phases
