# N8N Placeholder

Phase 0 reserves the N8N orchestration boundary without shipping workflow JSON yet.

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
- `Plan.md` also expects `DATA_PATH` in the N8N environment set. That alignment is still open and should be closed before Flow 2 implementation.
