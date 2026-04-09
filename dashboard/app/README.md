# Dashboard App Boundary

Phase 4 now ships the first real Next.js dashboard runtime under `dashboard/app/`.

Live routes:

- `/`
- `/review`
- `/posts`
- `/channels`
- `/catalogs`
- `/settings`

Phase ownership:

- `/` is real in Phase 4 and renders the Overview dashboard.
- `/review`, `/posts`, `/channels`, `/catalogs`, and `/settings` are intentionally shell-complete placeholders until their later phases land.

Reserved publish-side action events still live in [`scripts/_shared/contracts.py`](../../scripts/_shared/contracts.py):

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

Phase 4 dashboard-side structured events now emitted from the app:

- `dashboard.navigation.clicked`
- `dashboard.overview.activity.clicked`
- `dashboard.system_status.requested`
- `dashboard.system_status.degraded`
- `dashboard.system_status.failed`
- `dashboard.system_status.succeeded`
- `dashboard.media.requested`
- `dashboard.media.succeeded`
- `dashboard.media.failed`

Current status notes:

- The dashboard shell is now real and uses `.cursor/DESIGN_SYSTEM.md` as the shared visual system.
- The app is built with Next.js 14 App Router, Tailwind CSS, and Convex React.
- `app/api/system-status/route.ts` provides a read-only N8N health probe for the Overview page.
- `app/api/media/route.ts` safely bridges local `data/media/` image paths into the browser for dashboard thumbnails.
- The N8N status badge distinguishes `running`, `protected`, `unreachable`, and `misconfigured`. `protected` means the N8N instance is reachable but requires auth.
- The dashboard runtime accepts `NEXT_PUBLIC_CONVEX_URL` directly, or falls back to `CONVEX_URL` through `next.config.mjs` when the public value is omitted locally.
- If `NEXT_PUBLIC_N8N_URL` is omitted, the Overview should degrade to the expected `misconfigured` status instead of blocking the page.
- The Phase 3 ingestion contract guarantees `ai_failed` plus `failure_reason` so the future review page can show a clear AI fallback warning when manual editing is required.
- That guarantee is implemented in [`posts:create`](../convex/posts.ts).
- The Flow 1 example payload lives in [`flow1_ingest_template.json`](../../n8n/flows/flow1_ingest_template.json).
- The Overview feed already prefers flow metadata for labels where possible; raw canonical Telegram peer IDs remain storage keys, not preferred UI labels.
- Review, publish, catalog, and settings mutations remain deferred.
- Safari and iPhone Simulator validation are still pending and should be covered in later QA.

Verification notes:

- Repo-side checks now include `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` from `dashboard/`.
- Manual smoke validation should still confirm `/`, `/review`, `/api/system-status`, and local thumbnail rendering against a real workstation env.
- Route-level automated UI tests are still follow-up work; the current suite is helper-focused rather than full rendering coverage.
