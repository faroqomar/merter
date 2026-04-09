# Local Convex Components

Read this file when the component should live inside the current app and does not need to be published as an npm package.

## When to Choose This

- The user wants the simplest path
- The component only needs to work in this repo
- The goal is extracting app logic into a cleaner boundary

## Default Layout

Use this structure unless the repo already has a clear alternative pattern:

```text
convex/
  convex.config.ts
  components/
    <name>/
      convex.config.ts
      schema.ts
      <feature>.ts
```

## Workflow Notes

- Define the component with `defineComponent("<name>")`
- Install it from the app with `defineApp()` and `app.use(...)`
- Keep auth, env access, public API wrappers, and HTTP route mounting in the app
- Let the component own isolated tables and reusable backend workflows
- Add app wrappers if clients need to call into the component

## Wiring Component APIs

Components still export normal ESM functions. Define the component with `defineComponent("<name>")`, export its public functions or handlers from component files, then install it in the app with `defineApp()` and `app.use(...)`.

`app wrappers` means the small app-side adapter layer that imports or calls the component API and translates app concerns the component should not own, such as:

- auth resolution
- env var access
- client-facing argument shaping
- HTTP route mounting or middleware registration

Typical pattern:

1. export public functions from the component
2. install the component in the app with `app.use(...)`
3. call it from the app through `components.<name>...`
4. keep wrapper functions or middleware in the app for auth/env translation

Example:

```ts
// convex/components/notifications/lib.ts
export const listUnread = query({ /* ... */ });

// convex/convex.config.ts
const app = defineApp();
app.use(notifications);
export default app;

// convex/notifications.ts
export const myUnread = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    return await ctx.runQuery(components.notifications.lib.listUnread, { userId });
  },
});
```

## Checklist

- [ ] Component is inside `convex/components/<name>/`
- [ ] App installs it with `app.use(...)`
- [ ] Component owns only its own tables
- [ ] App wrappers handle client-facing calls when needed
