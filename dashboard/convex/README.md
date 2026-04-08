# Convex Placeholder

Phase 0 reserves the Convex data-layer contract without implementing schema or functions yet.

Reserved tables:

- `posts`
- `flows`
- `catalogs`
- `settings`

Reserved mutation/query names:

- `posts:create`
- `posts:markPosted`
- `posts:decline`
- `posts:updateContent`
- `posts:markCatalogIncluded`
- `posts:getPendingReview`
- `posts:getAll`
- `posts:getByDateRange`
- `posts:getStats`

Reserved mutation logging events live in [`scripts/_shared/contracts.py`](../../scripts/_shared/contracts.py):

- `convex.posts.create.requested`
- `convex.posts.create.succeeded`
- `convex.posts.create.failed`
- `convex.posts.markPosted.requested`
- `convex.posts.markPosted.succeeded`
- `convex.posts.markPosted.failed`
- `convex.posts.updateContent.requested`
- `convex.posts.updateContent.succeeded`
- `convex.posts.updateContent.failed`
- `convex.posts.markCatalogIncluded.requested`
- `convex.posts.markCatalogIncluded.succeeded`
- `convex.posts.markCatalogIncluded.failed`

Current follow-up notes:

- Reserve `convex.posts.decline.requested`, `convex.posts.decline.succeeded`, and `convex.posts.decline.failed` before `posts:decline` is implemented.
- Reserve the `ai_failed` fallback field from `Plan.md` before Flow 1 and the Convex post schema are implemented.
