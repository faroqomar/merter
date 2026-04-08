# N8N Boundary

Phase 1 keeps the N8N orchestration boundary reserved without shipping workflow JSON yet.

Reserved flows:

- Flow 1: ingest source channel every 15 minutes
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
- `DATA_PATH` is required in both `ROOT_REQUIRED_ENV_VARS` and `N8N_ENV_VARS` in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py), so contributors must set it in the root `.env`; the template entry already exists in [`.env.example`](../.env.example) and should be overridden from `/absolute/path/to/merter/data` to the operator's real absolute data directory before Flow 2 runs.
- Flow 2 expects `DATA_PATH` to be writable. The verification command is `mkdir -p "$DATA_PATH/catalogs" && test -w "$DATA_PATH" && test -w "$DATA_PATH/catalogs"`, and `start.sh` also creates the expected data directories during preflight.
- Flow 1 should treat scraper `source_channel` values as already-canonical durable Telegram peer ID strings from the scraper output, not as usernames that need to be re-normalized downstream. The authoritative scraper output field list lives in `SCRAPER_JSON_FIELDS` in [`scripts/_shared/contracts.py`](../scripts/_shared/contracts.py); the Phase 1 expected format for `source_channel` is a numeric peer ID string such as `-1001234567890`.
