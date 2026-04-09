# N8N Boundary

Phase 3 now ships the first real Gemini-aware N8N artifact for the repo:

- [`n8n/flows/flow1_ingest_template.json`](./flows/flow1_ingest_template.json)

Implemented now:

- Flow 1 template: ingest source channel every 15 minutes into Convex review state
- Gemini prompt generation with explicit fallback to review-safe original captions

Still reserved for later phases:

- Flow 2: generate and send the daily catalog at 08:00 local time
- Flow 3: publish approved posts via `POST /webhook/publish-post`

Reserved structured boundary events live in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py):

- `n8n.flow1.ingest.triggered`
- `n8n.flow1.ingest.ai_fallback`
- `n8n.flow1.ingest.saved_to_review`
- `n8n.flow1.ingest.failed`
- `n8n.flow2.catalog.triggered`
- `n8n.flow2.catalog.generated`
- `n8n.flow2.catalog.sent`
- `n8n.flow2.catalog.failed`
- `n8n.flow3.publish.triggered`
- `n8n.flow3.publish.telegram_posted`
- `n8n.flow3.publish.convex_updated`
- `n8n.flow3.publish.failed`

Runtime contract notes:

- Scripts called by N8N must keep stdout machine-readable and send operational logs to stderr only.
- The current N8N env mirror is defined in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py).
- Phase 2 normalizes the N8N pricing env contract to `DEFAULT_MARGIN` and `DEFAULT_MARGIN_TYPE`. `MY_MARGIN` is not part of the supported contract anymore.
- Keep real secrets in the untracked root `.env` or a local secrets manager, not in tracked example files or workflow JSON exports.
- `DATA_PATH` is required in both `ROOT_REQUIRED_ENV_VARS` and `N8N_ENV_VARS` in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py), so contributors must set it in the root `.env`; the template entry already exists in [`.env.example`](../.env.example) and should be overridden from `/absolute/path/to/merter/data` to the operator's real absolute data directory before Flow 2 runs.
- Flow 2 expects `DATA_PATH` to be writable. The verification command is `mkdir -p "$DATA_PATH/catalogs" && test -w "$DATA_PATH" && test -w "$DATA_PATH/catalogs"`, and `start.sh` also creates the expected data directories during preflight.
- Flow 1 should treat scraper `source_channel` values as already-canonical durable Telegram peer ID strings from the scraper output, not as usernames that need to be re-normalized downstream. The authoritative scraper output field list lives in `SCRAPER_JSON_FIELDS` in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py); the Phase 1 expected format for `source_channel` is a numeric peer ID string such as `-1001234567890`.

## Phase 3 Flow 1

The repo-owned template implements this path:

1. trigger every 15 minutes
2. run `telethon_scraper.py` with `--output json`
3. parse scraper stdout into one item per post
4. stop cleanly on empty results
5. compute pricing and build a review-ready post payload
6. build an AI prompt for eligible posts (posts with a non-empty normalized caption plus usable pricing)
7. call Gemini for eligible posts (the same priced, caption-valid subset) and normalize the result
8. persist via `posts:create`
9. emit structured N8N boundary logs for trigger, Gemini failure, AI fallback, and save-to-review

The template intentionally does not:

- write `approved`, `declined`, or `posted`
- call `telegram_post.py`
- create or sync `flows` records

### Flow 1 Logging

The Flow 1 template emits these structured boundary events via `console.log(JSON.stringify(...))` from Code nodes:

- `n8n.flow1.ingest.triggered`
- `n8n.flow1.ingest.failed`
- `n8n.flow1.ingest.ai_fallback`
- `n8n.flow1.ingest.saved_to_review`

`n8n.flow1.ingest.failed` is emitted when the Gemini enhancement step fails or returns an unusable response, but the ingestion path still saves a review-safe fallback row with the original caption. Hard workflow aborts before the save step still rely on N8N execution failure visibility and do not emit this event.

### Flow 1 Fallback Behavior

Flow 1 falls back to the original caption when:

- `price_found = false`
- `my_price <= 0`
- normalized source caption is empty
- Gemini request fails
- Gemini returns an invalid or empty payload

Fallback writes store:

- `generated_caption = original_caption`
- `ai_failed = true`
- `failure_reason` set to one of:
  - `price_missing_for_ai`
  - `empty_original_caption`
  - `gemini_http_error`
  - `gemini_invalid_response`
  - `gemini_empty_output`
- `status = "pending_review"`

Successful AI writes store:

- `generated_caption` from Gemini
- `ai_failed = false`
- the `failure_reason` field is omitted from the save payload and result

Gemini request handling in the committed template is intentionally bounded:

- the HTTP Request node uses an explicit 30-second timeout
- transient network, 5xx, and 429 responses all normalize to `gemini_http_error`
- the workflow does not enable node-level retries because the committed node uses `onError = continueRegularOutput`, and the current design prefers one bounded attempt plus immediate review-safe fallback

This keeps the Convex record shape aligned with the later review queue while preserving the rule that AI must never block ingestion.

### Flow 1 Pricing Rules

The template supports the planned formula types:

- `fixed`
- `percentage`
- `same`

If the `Flow Config` node does not supply a pricing type or margin, the template falls back to:

- `DEFAULT_MARGIN_TYPE`
- `DEFAULT_MARGIN`

`DEFAULT_MARGIN_TYPE` must be one of:

- `fixed`
- `percentage`
- `same`

Examples:

- `DEFAULT_MARGIN_TYPE=fixed` with `DEFAULT_MARGIN=5` means `$25 -> $30`
- `DEFAULT_MARGIN_TYPE=percentage` with `DEFAULT_MARGIN=20` means `$25 -> $30`
- `DEFAULT_MARGIN_TYPE=same` ignores the numeric margin and keeps `$25 -> $25`

When `price_found = false`, Flow 1 writes:

- `my_price = 0`
- `pricing_formula = "unpriced"`

The later review UI is expected to warn the operator and require a manual price before approval.

## Import And Local Setup

1. Start N8N locally and create the local operator account if needed.
2. In N8N, import [`n8n/flows/flow1_ingest_template.json`](./flows/flow1_ingest_template.json).
3. Set the N8N environment variables from the root `.env` contract:
   - `GEMINI_API_KEY`
   - `CONVEX_URL`
   - `CONVEX_API_KEY`
   - `SCRIPTS_PATH`
   - `DATA_PATH`
   - `DEFAULT_MARGIN`
   - `DEFAULT_MARGIN_TYPE`
   - Obtain `GEMINI_API_KEY` from Google AI Studio / Gemini API keys: [Using Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key).
4. Update the `Flow Config` node with the real per-channel values:
   - `source_channel`
   - `target_channel`
   - `category`
   - `pricing_type`
   - `pricing_value`
   - `ai_style_prompt`
   - `facebook_enabled`
5. Validate the Python command in `Execute Scraper` for the local workstation:
   - default template: `$env.PYTHON_BIN || python3.11`
6. Run a manual execution with a widened scrape window if needed by temporarily editing the command.
7. Activate the workflow only after Convex writes succeed and duplicate reruns stay idempotent.

### Flow Config: `ai_style_prompt`

- `ai_style_prompt` is an optional plain-text style hint appended to the base Gemini prompt after trimming and whitespace normalization.
- Multi-line input is allowed in N8N, but Flow 1 collapses internal whitespace to a single-space string before the Gemini request.
- Empty or whitespace-only values are treated as absent and do not trigger an error.
- The current template does not support placeholders or templating syntax inside `ai_style_prompt`; treat it as literal operator guidance.

Example values:

- `Use a premium tone and emphasize soft fabric and giftability.`
- `Keep it playful, mention family comfort, and avoid repeating the category name.`
- `Lead with the price, then one strong product benefit, then the standard CTA.`

Operator constraints:

- Keep it short, ideally one to three sentences, so it stays subordinate to the base prompt.
- Use plain text only; HTML or Markdown formatting is not interpreted specially.
- Do not include secrets, raw supplier identifiers, or instructions that contradict the required CTA and price mention.

## Phase 3 Operator Verification

Use a real local workstation to verify:

- priced posts save AI-generated captions with `ai_failed = false`
- unpriced posts save review-safe fallback rows with `failure_reason = "price_missing_for_ai"`
- Gemini request failures still save fallback rows and emit:
  - `n8n.flow1.ingest.failed`
  - `n8n.flow1.ingest.ai_fallback`
- repeated runs for the same source message stay deduped through `posts:create`
- no Flow 1 path writes publish-side states

### Verification Methodology

- Watch local N8N execution logs, PM2 process logs, or your structured event sink for `n8n.flow1.ingest.failed`, `n8n.flow1.ingest.ai_fallback`, and `n8n.flow1.ingest.saved_to_review`.
- Induce a Gemini failure by temporarily using an invalid `GEMINI_API_KEY` or blocking outbound access to `generativelanguage.googleapis.com`, then confirm the row still saves with `failure_reason = "gemini_http_error"`.
- Inspect Convex `posts` records and confirm:
  - priced success rows have `ai_failed = false` and omit `failure_reason`
  - unpriced rows have `failure_reason = "price_missing_for_ai"`
  - Gemini-fallback rows keep `generated_caption = original_caption`
- Re-run the same source message or scrape window and confirm `posts:create` returns a deduped result rather than inserting a second row.
- Confirm no Flow 1 execution writes publish-side states such as `approved`, `declined`, or `posted`.

## PM2 And Recovery Notes

- N8N should run under PM2 for restart safety.
- A Telethon session problem should be recovered by re-running `scripts/telethon_auth.py`, not by modifying the workflow.
- A malformed scraper stdout error is a hard contract break between Python and N8N and should be fixed in code before retrying broadly.
- Duplicate reruns are expected to be safe because `posts:create` is the authoritative dedupe boundary.
