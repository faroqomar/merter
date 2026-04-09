# Phase 4 Implementation Plan

## Goal

Ship the first real dashboard runtime in `dashboard/`:

- Next.js 14 App Router runs locally on `localhost:3000`
- the shared dashboard shell and all reserved routes exist
- `/` is the only fully implemented page in this phase
- Overview reads live Convex data and updates in real time
- no review, publish, catalog, or settings mutation path lands early

Phase 4 is the dashboard-core phase only. It must prepare the app for Phase 5 through Phase 7 without quietly implementing them.

## Current App State

- `dashboard/` already exists and already contains the live Convex workspace.
- `dashboard/package.json` is still Convex-only and does not yet provide a Next.js runtime.
- `dashboard/app/` contains only `README.md`; no real routes or components exist yet.
- `dashboard/.env.local.example` already reserves the dashboard env surface.
- `dashboard/convex/schema.ts` already contains `posts`, `flows`, `catalogs`, and `settings`.
- `dashboard/convex/posts.ts` currently exposes only:
  - `posts:create`
  - `posts:existsBySourceMsgId`
- Phase 3 already writes review-ready posts with:
  - `status = "pending_review"`
  - `generated_caption`
  - `my_price`
  - `ai_failed`
  - `failure_reason`

This means Phase 4 must layer a dashboard app onto an existing Convex backend, not bootstrap a blank dashboard from scratch.

## Affected Subsystems

### Directly Changed In Phase 4

- `@LocalOps`
  - dashboard env contract
  - localhost startup assumptions
  - dashboard developer workflow
- `@ConvexOps`
  - overview queries
  - supporting indexes
  - dashboard-facing read models
- `@DashboardOps`
  - App Router app scaffold
  - shell, navigation, providers, routes
  - Overview page wiring
- `@Pixel`
  - shared tokens
  - global CSS
  - shell layout language
  - status, chart, and panel styling

### Boundary-Checked But Not Implemented In Phase 4

- `@ScraperOps`
  - preserve scraper and poster script contracts
  - no Telethon auth, scrape, or post script changes
- `@FlowOps`
  - preserve Flow 1 read compatibility
  - allow a read-only N8N health probe only
  - no Flow 2 or Flow 3 implementation work
- `@CaptionOps`
  - preserve AI fallback fields and review editability
  - no Gemini prompt or fallback changes
- `@CatalogOps`
  - preserve catalog data model compatibility
  - no PDF generation or catalog workflow changes

## Dependency Order

Per `@Orchestrator`, keep the chain minimal and explicit:

1. `@Planner`
   - lock scope to dashboard shell plus Overview
2. `@LocalOps`
   - finalize env and localhost runtime assumptions
3. `@ScraperOps`
   - confirm Phase 4 is read-only with respect to Python and Telethon boundaries
4. `@FlowOps`
   - define the allowed N8N touch surface: status probe only
5. `@ConvexOps`
   - add overview read functions and only the indexes they need
6. `@DashboardOps`
   - build the actual Next.js app, providers, routes, and Overview page
7. `@Pixel`
   - apply the design system to shell, panels, charts, and states
8. `@CaptionOps`
   - confirm the Overview and future shell preserve AI warning signals
9. `@CatalogOps`
   - confirm catalog-facing data compatibility remains intact
10. `@DocsKeeper`
    - update dashboard and project docs
11. `@ReleaseQA`
    - verify startup, subscriptions, placeholders, and scope discipline

## Phase Boundary

### In Scope

- add a real Next.js runtime to `dashboard/`
- preserve the existing Convex workspace and generated files
- add app shell, navigation, providers, and route files
- fully implement `/`
- add overview-specific Convex queries and indexes
- add a non-blocking N8N status probe for the shell
- add dashboard build, lint, typecheck, and smoke-test scripts
- update docs to reflect the new dashboard reality

### Out Of Scope

- review queue interactions
- save, decline, approve, or publish actions
- Flow 3 webhook wiring
- `telegram_post.py`
- Flow 2 catalog generation
- `/posts` table implementation
- `/channels` flow CRUD
- `/catalogs` browsing or regenerate actions
- `/settings` mutations or connection testing
- Facebook integration
- auth

## Specialist Decisions

### `@LocalOps`

- Do not run `create-next-app` against `dashboard/`; scaffold the missing app files manually so the existing Convex workspace is not overwritten.
- Dashboard runtime remains local-first:
  - Next.js on `http://localhost:3000`
  - N8N expected at `http://localhost:5678`
- Phase 4 dashboard env contract:
  - `NEXT_PUBLIC_CONVEX_URL`
  - `NEXT_PUBLIC_N8N_URL`
- Reserved but still not used by runtime logic in Phase 4:
  - `NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK`
  - `N8N_API_KEY`
- Keep real values only in untracked local env files.
- No PM2 work is required to complete Phase 4, but docs should preserve the existing local-service startup order.

### `@ScraperOps`

- No changes to:
  - `scripts/telethon_auth.py`
  - `scripts/telethon_scraper.py`
  - `scripts/telegram_post.py`
- No changes to scraper CLI flags or stdout JSON shape.
- The dashboard reads persisted Convex rows only and must not depend on scraper stdout or local script execution.
- Preserve dedupe semantics:
  - `source_channel + source_message_id`

### `@FlowOps`

- Phase 4 does not modify:
  - Flow 1 ingestion logic
  - Flow 2 daily catalog flow
  - Flow 3 publish webhook flow
- The only allowed N8N-facing addition is a lightweight dashboard-side health probe.
- The status probe is informative only:
  - no webhook side effects
  - no retry loops
  - no assumptions that N8N API auth is enabled
- Active flow count shown in the dashboard comes from Convex `flows` records, not from live N8N REST inventory.

### `@ConvexOps`

- Add overview read functions only. No publish-side mutations land in Phase 4.
- Required public query surface:
  - `posts:getStats`
  - `posts:getOverviewSeries`
  - `posts:listRecentActivity`
  - `flows:getActiveCount`
- Index additions must be additive and phase-justified:
  - `posts.by_scraped_at`
  - `posts.by_status_and_created_at`
  - `posts.by_status_and_reviewed_at`
  - `flows.by_is_active`
- Query rules:
  - use bounded reads only
  - no unbounded `.collect()`
  - no filter-based table scans where an index is required
  - return chart-ready and feed-ready data rather than raw table dumps
- Do not expose settings secrets or invent a new operational metrics table in this phase.

### `@DashboardOps`

- Build the app inside `dashboard/` with App Router and a shared shell.
- Create real route files for:
  - `/`
  - `/review`
  - `/posts`
  - `/channels`
  - `/catalogs`
  - `/settings`
- Only `/` is fully implemented.
- All other routes must be honest placeholders that identify the later phase owning the real behavior.
- The shell must include:
  - sidebar navigation
  - top status area
  - page content frame
  - provider wrapper for Convex React
- The Overview page must render:
  - stats cards
  - charts
  - recent activity feed
  - system status row

### `@Pixel`

- Start the design system at the foundation layer:
  - CSS variables in `app/globals.css`
  - warm neutral backgrounds
  - strong panel borders
  - clear status accents
  - visible focus rings
- Follow `.cursor/DESIGN_SYSTEM.md` directly:
  - `Manrope` for UI hierarchy
  - `IBM Plex Sans` for dense metadata and numbers
  - warm canvas and panel palette
  - light-first control-desk styling
- Charts must stay restrained and legible, not decorative.
- Placeholder pages must still look like part of the real app, not temporary raw text screens.

### `@CaptionOps`

- No Gemini prompt changes in Phase 4.
- The Overview feed and later shell must preserve the future review needs:
  - visible `ai_failed` signal
  - clear editability expectations for generated content
  - separation between source content and generated content
- Overview activity items may surface AI warning state, but they must not expose prompt internals or create alternate caption paths.

### `@CatalogOps`

- No changes to `generate_pdf.py`, catalog selection logic, or catalog mutations.
- Phase 4 must not block or reshape later catalog browsing needs.
- Keep `catalogs` table compatibility intact for:
  - date-based listing
  - stable `pdf_path`
  - category counts
  - sent timestamps

## Interface Changes

### Dashboard Runtime

Add the missing runtime files under `dashboard/`:

- `tsconfig.json`
- `next-env.d.ts`
- `next.config.*`
- `postcss.config.*`
- `tailwind.config.*`
- `app/layout.tsx`
- `app/page.tsx`
- `app/globals.css`
- `app/providers.tsx`
- `app/review/page.tsx`
- `app/posts/page.tsx`
- `app/channels/page.tsx`
- `app/catalogs/page.tsx`
- `app/settings/page.tsx`
- shared files under `components/` and `lib/`

### Package Surface

Upgrade `dashboard/package.json` in place.

Required scripts:

- `dev`
- `build`
- `lint`
- `typecheck`
- existing `test`
- existing Convex scripts

Required packages for Phase 4:

- `next@^14.0.0`
- `react@^18.0.0`
- `react-dom@^18.0.0`
- `tailwindcss@^3.0.0`
- `postcss@^8.0.0`
- `autoprefixer@^10.0.0`
- `lucide-react@^0.0.0`
- `recharts@^2.0.0`
- `date-fns@^4.0.0`
- `typescript@^5.0.0`
- `@types/react@^18.0.0`
- `@types/node@^20.0.0`

Keep Phase 4 lean:

- no Radix dependency unless a real shell requirement appears during implementation
- no speculative data-grid or form-library dependency

### Convex Surface

#### `posts:getStats`

Returns:

- `pendingReviewCount`
- `postsTodayCount`
- `postsLast7DaysCount`
- `approvalRateLast7Days`
- `lastScrapeAt`

Rules:

- `approvalRateLast7Days` is `null` when there is no reviewed sample
- `approvalRateLast7Days` is a forward-looking Phase 4 API field and should remain `null` until real review functionality begins to write approved or declined rows
- `lastScrapeAt` comes from persisted post data only

#### `posts:getOverviewSeries`

Returns chart-ready series for:

- posts per day over 14 days
- posts by category over 14 days
- approval versus decline trend over 7 days

Rules:

- zero-fill date buckets
- keep payload client-light
- the approval versus decline trend is a forward-looking Phase 4 series and should stay empty or zeroed until review functionality is enabled

#### `posts:listRecentActivity`

Returns a bounded newest-first feed with:

- `postId`
- `thumbnailPath`
- `category`
- `sourceLabel`
- `targetLabel`
- `createdAt`
- `status`
- `aiFailed`

Rules:

- default limit `10`
- hard cap `20`
- prefer `pending_review` rows

#### `flows:getActiveCount`

Returns:

- `activeCount`
- `hasFlowRecords`

Rules:

- if there are no `flows` rows yet, the UI must say that clearly

### N8N Status Probe

Add one app-local read-only status probe, for example:

- `dashboard/app/api/system-status/route.ts`

Behavior:

- read `NEXT_PUBLIC_N8N_URL` for the client-visible operator URL and allow a server-only override through `N8N_URL`
- use a short timeout
- return only:
  - `running`
  - `protected`
  - `unreachable`
  - `misconfigured`

Rules:

- no publish webhook call
- no N8N workflow mutation
- no failure propagation that blocks page render

### Route Behavior

- `/` is fully functional in Phase 4
- `/review`, `/posts`, `/channels`, `/catalogs`, `/settings` must be clickable and shell-complete
- placeholder pages must state which later phase owns the real feature
- no placeholder route may expose fake controls that imply implemented backend behavior

## Failure Handling

### Env And Startup

- missing `NEXT_PUBLIC_CONVEX_URL` must produce a clear configuration state in the app instead of a crash
- missing `NEXT_PUBLIC_N8N_URL` affects only the N8N badge, not the whole Overview page

### Convex Reads

- loading states use real skeletons or muted placeholders
- errors remain section-scoped and do not tear down the shell
- empty databases render truthful zero-state cards, feed, and chart states

### Labels And Media

- source labels should prefer human-readable flow metadata when available
- if no better label exists, use a concise fallback derived from the canonical source identity
- broken or missing local thumbnails degrade to a stable placeholder tile

### Phase Guardrails

- no action may transition a post out of `pending_review` in this phase
- no dashboard path may bypass manual review
- no client code may expose secrets from root `.env` or dashboard server-only config

## Verification Steps

### Automated

Run inside `dashboard/`:

- `npm test`
- `npm run lint`
- `npm run typecheck`
- `npm run build`

### Manual

- `npm run dev` serves the dashboard on `http://localhost:3000`
- sidebar navigation works across all reserved routes
- `/` renders without runtime or console errors
- Overview shows correct zero states when there are no posts
- Overview updates through the live Convex subscription within 5 to 10 seconds after a new `pending_review` row is created through the existing ingest path, without a manual refresh
- N8N offline or misconfigured state only degrades the N8N badge
- placeholder routes do not expose working review, publish, catalog, or settings controls

### Scope Checks

- no script contract changed
- no N8N flow contract changed
- no prompt contract changed
- no catalog contract changed
- dedupe semantics remain unchanged
- manual review remains the only publish gate

## Docs That Must Be Updated

- `dashboard/app/README.md`
- `dashboard/convex/README.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.TODO/Plan.md`
  - update the current-repo alignment notes if the old Phase 4 bootstrap steps remain misleading

## Completion Checklist

- [ ] `dashboard/` runs as a real Next.js App Router app
- [ ] the existing Convex workspace remains intact
- [ ] the shared shell exists for all reserved routes
- [ ] `/` is fully implemented with live Convex data
- [ ] placeholder routes are honest and navigable
- [ ] the design system foundations are in place
- [ ] Overview uses bounded Convex queries and correct indexes
- [ ] N8N status is read-only and non-blocking
- [ ] no Phase 5 through Phase 7 behavior leaked into Phase 4
- [ ] docs match the shipped dashboard-core implementation
