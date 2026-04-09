import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { logConvexEvent } from "./logging.js";
import { buildCreateResult, buildSourceTupleKey, normalizeCreateArgs } from "./posts.logic.js";

const component = "convex.posts";

const categoryValidator = v.union(
  v.literal("casual"),
  v.literal("dress"),
  v.literal("home"),
  v.literal("other"),
);

const statusValidator = v.union(
  v.literal("scraped"),
  v.literal("processing"),
  v.literal("pending_review"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("posted"),
  v.literal("failed"),
);

const createStatusValidator = v.union(
  v.literal("scraped"),
  v.literal("processing"),
  v.literal("pending_review"),
);

const createArgsValidator = {
  source_channel: v.string(),
  source_message_id: v.number(),
  category: v.optional(categoryValidator),
  target_channel: v.optional(v.string()),
  flow_id: v.optional(v.id("flows")),
  photo_paths: v.array(v.string()),
  photo_count: v.optional(v.number()),
  original_caption: v.string(),
  original_price: v.number(),
  price_found: v.boolean(),
  original_currency: v.string(),
  generated_caption: v.optional(v.string()),
  my_price: v.optional(v.number()),
  pricing_formula: v.optional(v.string()),
  status: v.optional(createStatusValidator),
  telegram_message_id: v.optional(v.number()),
  facebook_post_id: v.optional(v.string()),
  facebook_enabled: v.optional(v.boolean()),
  catalog_included: v.optional(v.boolean()),
  catalog_date: v.optional(v.string()),
  scraped_at: v.optional(v.number()),
  posted_at: v.optional(v.number()),
  reviewed_at: v.optional(v.number()),
  caption_edited: v.optional(v.boolean()),
  price_edited: v.optional(v.boolean()),
  decline_reason: v.optional(v.string()),
  ai_failed: v.optional(v.boolean()),
  failure_reason: v.optional(v.string()),
};

export const existsBySourceMsgId = query({
  args: {
    source_channel: v.string(),
    source_message_id: v.number(),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.existsBySourceMsgId.requested", "DEBUG", {
      source_channel: args.source_channel,
      source_message_id: args.source_message_id,
    });

    try {
      const existing = await ctx.db
        .query("posts")
        .withIndex("by_source_msg", (q) =>
          q.eq("source_channel", args.source_channel).eq("source_message_id", args.source_message_id),
        )
        .first();
      const exists = existing !== null;

      logConvexEvent(component, "convex.posts.existsBySourceMsgId.succeeded", "DEBUG", {
        source_channel: args.source_channel,
        source_message_id: args.source_message_id,
        exists,
      });
      return exists;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.existsBySourceMsgId.failed", "ERROR", {
        source_channel: args.source_channel,
        source_message_id: args.source_message_id,
        reason,
      });
      throw error;
    }
  },
});

export const create = mutation({
  args: createArgsValidator,
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.create.requested", "INFO", {
      source_channel: args.source_channel,
      source_message_id: args.source_message_id,
      photo_count: args.photo_paths.length,
      source_key: buildSourceTupleKey(args.source_channel, args.source_message_id),
    });

    try {
      const existing = await ctx.db
        .query("posts")
        .withIndex("by_source_msg", (q) =>
          q.eq("source_channel", args.source_channel).eq("source_message_id", args.source_message_id),
        )
        .first();

      if (existing) {
        logConvexEvent(component, "convex.posts.create.deduped", "INFO", {
          source_channel: args.source_channel,
          source_message_id: args.source_message_id,
          post_id: existing._id,
          status: existing.status,
          ai_failed: existing.ai_failed,
          source_key: buildSourceTupleKey(args.source_channel, args.source_message_id),
        });
        return buildCreateResult({
          postId: existing._id,
          status: existing.status,
          aiFailed: existing.ai_failed,
          failureReason: existing.failure_reason,
          deduped: true,
        });
      }

      const record = normalizeCreateArgs(args);
      const postId = await ctx.db.insert("posts", record);

      logConvexEvent(component, "convex.posts.create.succeeded", "INFO", {
        source_channel: args.source_channel,
        source_message_id: args.source_message_id,
        post_id: postId,
        status: record.status,
        ai_failed: record.ai_failed,
        source_key: buildSourceTupleKey(args.source_channel, args.source_message_id),
      });

      return buildCreateResult({
        postId,
        status: record.status,
        aiFailed: record.ai_failed,
        failureReason: record.failure_reason,
        deduped: false,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.create.failed", "ERROR", {
        source_channel: args.source_channel,
        source_message_id: args.source_message_id,
        reason,
        source_key: buildSourceTupleKey(args.source_channel, args.source_message_id),
      });
      throw error;
    }
  },
});
