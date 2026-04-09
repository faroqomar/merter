# Dashboard App Boundary

Phase 1 reserves the dashboard route surface and action-level logging contract while postponing Next.js bootstrapping. The phase bump reflects that Phase 1 delivered live scraping and Convex storage contracts; see `.TODO/Plan.md` for the full milestone breakdown.

Reserved routes:

- `/`
- `/review`
- `/posts`
- `/channels`
- `/catalogs`
- `/settings`

Reserved structured action events live in [`scripts/_shared/contracts.py`](../../scripts/_shared/contracts.py):

- `dashboard.review.approve.clicked`
- `dashboard.review.approve.succeeded`
- `dashboard.review.approve.failed`
- `dashboard.review.decline.clicked`
- `dashboard.review.decline.succeeded`
- `dashboard.review.decline.failed`
- `dashboard.review.save.clicked`
- `dashboard.review.save.succeeded`
- `dashboard.review.save.failed`
- `dashboard.catalogs.generate_now.clicked`
- `dashboard.catalogs.generate_now.succeeded`
- `dashboard.catalogs.generate_now.failed`

Current status notes:

- There is no real Next.js dashboard yet. This file reserves routes and action names only.
- `.cursor/DESIGN_SYSTEM.md` becomes binding when Phase 4 UI implementation starts.
- The Phase 3 ingestion contract now guarantees `ai_failed` plus `failure_reason` so the future review page can show a clear AI fallback warning when manual editing is required; see [`posts:create`](../convex/posts.ts) and the Flow 1 save payload in [`flow1_ingest_template.json`](../../n8n/flows/flow1_ingest_template.json).
- The future review page still needs human-friendly source and target labels; raw canonical Telegram peer IDs should remain storage keys, not final UI labels.
- Safari and iPhone Simulator validation are deferred until real dashboard pages exist.
- No design-system code has landed yet.
- Recommend introducing shared tokens or theme scaffolding in Phase 4 before page-by-page UI work starts.
