# N8N Boundary

Phase 2 now ships the first real N8N artifact for the repo:

- [`n8n/flows/flow1_ingest_template.json`](./flows/flow1_ingest_template.json)

Implemented now:

- Flow 1 template: ingest source channel every 15 minutes into Convex review state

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

## Phase 2 Flow 1

The repo-owned template implements this path:

1. trigger every 15 minutes
2. run `telethon_scraper.py` with `--output json`
3. parse scraper stdout into one item per post
4. stop cleanly on empty results
5. compute pricing and build a review-ready post payload
6. persist via `posts:create`
7. emit structured N8N boundary logs for trigger, AI fallback, and save-to-review

The template intentionally does not:

- call Gemini yet
- write `approved`, `declined`, or `posted`
- call `telegram_post.py`
- create or sync `flows` records

### Flow 1 Logging

The Flow 1 template emits these structured boundary events via `console.log(JSON.stringify(...))` from Code nodes:

- `n8n.flow1.ingest.triggered`
- `n8n.flow1.ingest.ai_fallback`
- `n8n.flow1.ingest.saved_to_review`

`n8n.flow1.ingest.failed` remains part of the contract and should be surfaced by the workflow execution log plus operator recovery docs whenever a node fails before the save step.

### Flow 1 Fallback Behavior

Until Phase 3 adds Gemini, Flow 1 stores:

- `generated_caption = original_caption`
- `ai_failed = true`
- `failure_reason = "phase_2_gemini_deferred"`
- `status = "pending_review"`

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
   - `CONVEX_URL`
   - `CONVEX_API_KEY`
   - `SCRIPTS_PATH`
   - `DATA_PATH`
   - `DEFAULT_MARGIN`
   - `DEFAULT_MARGIN_TYPE`
4. Update the `Flow Config` node with the real per-channel values:
   - `source_channel`
   - `target_channel`
   - `category`
   - `pricing_type`
   - `pricing_value`
   - `facebook_enabled`
5. Validate the Python command in `Execute Scraper` for the local workstation:
   - default template: `$env.PYTHON_BIN || python3.11`
6. Run a manual execution with a widened scrape window if needed by temporarily editing the command.
7. Activate the workflow only after Convex writes succeed and duplicate reruns stay idempotent.

## PM2 And Recovery Notes

- N8N should run under PM2 for restart safety.
- A Telethon session problem should be recovered by re-running `scripts/telethon_auth.py`, not by modifying the workflow.
- A malformed scraper stdout error is a hard contract break between Python and N8N and should be fixed in code before retrying broadly.
- Duplicate reruns are expected to be safe because `posts:create` is the authoritative dedupe boundary.
