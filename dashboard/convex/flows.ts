import { query } from "./_generated/server";
import { logConvexEvent } from "./logging.js";

const component = "convex.flows";

export const getActiveCount = query({
  args: {},
  handler: async (ctx) => {
    logConvexEvent(component, "convex.flows.getActiveCount.requested", "DEBUG", {});

    try {
      let activeCount = 0;
      for await (const _flow of ctx.db.query("flows").withIndex("by_is_active", (q) => q.eq("is_active", true))) {
        activeCount += 1;
      }

      const hasInactiveFlow =
        (await ctx.db.query("flows").withIndex("by_is_active", (q) => q.eq("is_active", false)).first()) !== null;
      const payload = {
        activeCount,
        hasFlowRecords: activeCount > 0 || hasInactiveFlow,
      };

      logConvexEvent(component, "convex.flows.getActiveCount.succeeded", "DEBUG", payload);
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.flows.getActiveCount.failed", "ERROR", { reason });
      throw error;
    }
  },
});
