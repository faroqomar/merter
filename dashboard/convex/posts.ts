import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { logConvexEvent } from "./logging.js";
import {
  buildActivityLabels,
  buildRecentDayKeys,
  getLocalDayWindowStart,
  getLocalDayKey,
  normalizeRecentActivityLimit,
  normalizeTimezoneOffsetMinutes,
} from "./overview.logic.js";
import {
  buildCreateResult,
  buildSourceTupleKey,
  matchesPostsFilters,
  normalizeCreateArgs,
  normalizeDeclineReason,
  normalizeEditableCaption,
  normalizeEditablePrice,
  normalizePostsPage,
  normalizePostsPageSize,
} from "./posts.logic.js";

const component = "convex.posts";
const MAX_PENDING_REVIEW_ITEMS = 100;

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

async function countPostsByStatusAndCreatedAt(
  ctx: QueryCtx,
  status: Doc<"posts">["status"],
  createdAtGte = 0,
): Promise<number> {
  let count = 0;
  for await (const _post of ctx.db
    .query("posts")
    .withIndex("by_status_and_created_at", (q) => q.eq("status", status).gte("created_at", createdAtGte))) {
    count += 1;
  }
  return count;
}

async function countPostsByCreatedWindow(ctx: QueryCtx, createdAtGte: number): Promise<number> {
  let count = 0;
  for await (const _post of listPostsByCreatedWindow(ctx, createdAtGte)) {
    count += 1;
  }
  return count;
}

function listPostsByCreatedWindow(ctx: QueryCtx, createdAtGte: number) {
  return ctx.db.query("posts").withIndex("by_created", (q) => q.gte("created_at", createdAtGte));
}

async function countReviewedPostsByWindow(
  ctx: QueryCtx,
  status: "approved" | "declined" | "posted",
  reviewedAtGte: number,
): Promise<number> {
  let count = 0;
  for await (const _post of listReviewedPostsByWindow(ctx, status, reviewedAtGte)) {
    count += 1;
  }
  return count;
}

function listReviewedPostsByWindow(
  ctx: QueryCtx,
  status: "approved" | "declined" | "posted",
  reviewedAtGte: number,
) {
  return ctx.db
    .query("posts")
    .withIndex("by_status_and_reviewed_at", (q) => q.eq("status", status).gte("reviewed_at", reviewedAtGte));
}

async function resolveFlowForSource(
  ctx: QueryCtx,
  sourceChannel: string,
  cache: Map<string, Doc<"flows"> | null>,
): Promise<Doc<"flows"> | null> {
  if (cache.has(sourceChannel)) {
    return cache.get(sourceChannel) ?? null;
  }

  const flow = await ctx.db.query("flows").withIndex("by_source_channel", (q) => q.eq("source_channel", sourceChannel)).first();
  cache.set(sourceChannel, flow);
  return flow;
}

async function decoratePosts(ctx: QueryCtx, posts: Doc<"posts">[]) {
  const flowCache = new Map<string, Doc<"flows"> | null>();
  const flowIds = [...new Set(posts.map((post) => post.flow_id).filter((flowId): flowId is Id<"flows"> => flowId !== undefined))];
  const flowEntries = await Promise.all(flowIds.map(async (flowId) => [flowId, await ctx.db.get(flowId)] as const));
  const flowById = new Map(flowEntries);

  return Promise.all(
    posts.map(async (post) => {
      const flow = post.flow_id ? (flowById.get(post.flow_id) ?? null) : await resolveFlowForSource(ctx, post.source_channel, flowCache);
      const labels = buildActivityLabels(post, flow);
      return {
        ...post,
        sourceLabel: labels.sourceLabel,
        targetLabel: labels.targetLabel,
        thumbnailPath: post.photo_paths[0] ?? null,
        flowName: flow?.name ?? null,
      };
    }),
  );
}

function normalizeTargetChannel(value: string | undefined) {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed || undefined;
}

function listPostsForBrowser(
  ctx: QueryCtx,
  args: {
    status?: Doc<"posts">["status"];
    category?: Doc<"posts">["category"];
    target_channel?: string;
  },
): AsyncIterable<Doc<"posts">> {
  if (args.status) {
    return ctx.db.query("posts").withIndex("by_status_and_created_at", (q) => q.eq("status", args.status!)).order("desc");
  }

  if (args.target_channel) {
    return ctx.db
      .query("posts")
      .withIndex("by_target_channel_and_created_at", (q) => q.eq("target_channel", args.target_channel!))
      .order("desc");
  }

  if (args.category) {
    return ctx.db.query("posts").withIndex("by_category_and_created_at", (q) => q.eq("category", args.category!)).order("desc");
  }

  return ctx.db.query("posts").withIndex("by_created").order("desc");
}

async function collectTargetChannels(ctx: QueryCtx): Promise<string[]> {
  const values = new Set<string>();
  for await (const row of ctx.db.query("posts").withIndex("by_created").order("desc")) {
    const targetChannel = normalizeTargetChannel(row.target_channel);
    if (targetChannel) {
      values.add(targetChannel);
    }
  }

  return [...values].sort((left, right) => left.localeCompare(right));
}

async function getExistingPostOrThrow(ctx: MutationCtx, postId: Id<"posts">) {
  const existing = await ctx.db.get(postId);
  if (!existing) {
    throw new Error("post not found.");
  }
  return existing;
}

export const getStats = query({
  args: {
    timezoneOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const timezoneOffsetMinutes = normalizeTimezoneOffsetMinutes(args.timezoneOffsetMinutes);
    const now = Date.now();
    const dayStart = getLocalDayWindowStart(now, timezoneOffsetMinutes);
    const weekStart = getLocalDayWindowStart(now, timezoneOffsetMinutes, 6);

    logConvexEvent(component, "convex.posts.getStats.requested", "DEBUG", {
      timezone_offset_minutes: timezoneOffsetMinutes,
      day_start: dayStart,
      week_start: weekStart,
    });

    try {
      const [
        pendingReviewCount,
        postsTodayCount,
        postsLast7DaysCount,
        approvedLast7DaysCount,
        postedLast7DaysCount,
        declinedLast7DaysCount,
        latestScrape,
      ] = await Promise.all([
        countPostsByStatusAndCreatedAt(ctx, "pending_review", 0),
        countPostsByCreatedWindow(ctx, dayStart),
        countPostsByCreatedWindow(ctx, weekStart),
        countReviewedPostsByWindow(ctx, "approved", weekStart),
        countReviewedPostsByWindow(ctx, "posted", weekStart),
        countReviewedPostsByWindow(ctx, "declined", weekStart),
        ctx.db.query("posts").withIndex("by_scraped_at").order("desc").first(),
      ]);

      const approvedOutcomeCount = approvedLast7DaysCount + postedLast7DaysCount;
      const reviewedLast7DaysCount = approvedOutcomeCount + declinedLast7DaysCount;
      const payload = {
        pendingReviewCount,
        postsTodayCount,
        postsLast7DaysCount,
        approvalRateLast7Days:
          reviewedLast7DaysCount === 0 ? null : Math.round((approvedOutcomeCount / reviewedLast7DaysCount) * 1000) / 10,
        lastScrapeAt: latestScrape?.scraped_at ?? null,
      };

      logConvexEvent(component, "convex.posts.getStats.succeeded", "DEBUG", payload);
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.getStats.failed", "ERROR", { reason });
      throw error;
    }
  },
});

export const getOverviewSeries = query({
  args: {
    timezoneOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const timezoneOffsetMinutes = normalizeTimezoneOffsetMinutes(args.timezoneOffsetMinutes);
    const now = Date.now();
    const postsWindowStart = getLocalDayWindowStart(now, timezoneOffsetMinutes, 13);
    const reviewWindowStart = getLocalDayWindowStart(now, timezoneOffsetMinutes, 6);

    logConvexEvent(component, "convex.posts.getOverviewSeries.requested", "DEBUG", {
      timezone_offset_minutes: timezoneOffsetMinutes,
      posts_window_start: postsWindowStart,
      review_window_start: reviewWindowStart,
    });

    try {
      const postDayKeys = buildRecentDayKeys(14, now, timezoneOffsetMinutes);
      const reviewDayKeys = buildRecentDayKeys(7, now, timezoneOffsetMinutes);
      const postsPerDayCounts = new Map(postDayKeys.map((key) => [key, 0]));
      const categoryCounts = new Map([
        ["casual", 0],
        ["dress", 0],
        ["home", 0],
        ["other", 0],
      ]);
      const reviewBuckets = new Map(reviewDayKeys.map((key) => [key, { approved: 0, declined: 0 }]));

      for await (const post of listPostsByCreatedWindow(ctx, postsWindowStart)) {
        const dayKey = getLocalDayKey(post.created_at, timezoneOffsetMinutes);
        if (postsPerDayCounts.has(dayKey)) {
          postsPerDayCounts.set(dayKey, (postsPerDayCounts.get(dayKey) ?? 0) + 1);
        }

        const category =
          post.category === "casual" || post.category === "dress" || post.category === "home" || post.category === "other"
            ? post.category
            : "other";
        categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
      }

      for await (const post of listReviewedPostsByWindow(ctx, "approved", reviewWindowStart)) {
        if (!post.reviewed_at) {
          continue;
        }
        const bucket = reviewBuckets.get(getLocalDayKey(post.reviewed_at, timezoneOffsetMinutes));
        if (bucket) {
          bucket.approved += 1;
        }
      }

      for await (const post of listReviewedPostsByWindow(ctx, "posted", reviewWindowStart)) {
        if (!post.reviewed_at) {
          continue;
        }
        const bucket = reviewBuckets.get(getLocalDayKey(post.reviewed_at, timezoneOffsetMinutes));
        if (bucket) {
          bucket.approved += 1;
        }
      }

      for await (const post of listReviewedPostsByWindow(ctx, "declined", reviewWindowStart)) {
        if (!post.reviewed_at) {
          continue;
        }
        const bucket = reviewBuckets.get(getLocalDayKey(post.reviewed_at, timezoneOffsetMinutes));
        if (bucket) {
          bucket.declined += 1;
        }
      }

      const payload = {
        postsPerDay: postDayKeys.map((date) => ({ date, count: postsPerDayCounts.get(date) ?? 0 })),
        postsByCategory: ["casual", "dress", "home", "other"].map((category) => ({
          category,
          count: categoryCounts.get(category) ?? 0,
        })),
        approvalTrend: reviewDayKeys.map((date) => ({
          date,
          approved: reviewBuckets.get(date)?.approved ?? 0,
          declined: reviewBuckets.get(date)?.declined ?? 0,
        })),
      };

      logConvexEvent(component, "convex.posts.getOverviewSeries.succeeded", "DEBUG", {
        posts_per_day_points: payload.postsPerDay.length,
        posts_by_category_points: payload.postsByCategory.length,
        approval_trend_points: payload.approvalTrend.length,
      });
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.getOverviewSeries.failed", "ERROR", { reason });
      throw error;
    }
  },
});

export const listRecentActivity = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = normalizeRecentActivityLimit(args.limit);

    logConvexEvent(component, "convex.posts.listRecentActivity.requested", "DEBUG", { limit });

    try {
      let posts = await ctx.db
        .query("posts")
        .withIndex("by_status_and_created_at", (q) => q.eq("status", "pending_review"))
        .order("desc")
        .take(limit);

      if (posts.length === 0) {
        posts = await ctx.db.query("posts").withIndex("by_created").order("desc").take(limit);
      }

      const items = await decoratePosts(ctx, posts);

      const payload = items.map((item) => ({
        postId: item._id,
        thumbnailPath: item.thumbnailPath,
        category: item.category,
        sourceLabel: item.sourceLabel,
        targetLabel: item.targetLabel,
        createdAt: item.created_at,
        status: item.status,
        aiFailed: item.ai_failed,
      }));

      logConvexEvent(component, "convex.posts.listRecentActivity.succeeded", "DEBUG", { result_count: payload.length });
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.listRecentActivity.failed", "ERROR", { reason });
      throw error;
    }
  },
});

export const getPendingReview = query({
  args: {
    postId: v.optional(v.id("posts")),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.getPendingReview.requested", "DEBUG", {
      requested_post_id: args.postId ?? null,
    });

    try {
      const [rows, totalCount] = await Promise.all([
        ctx.db
          .query("posts")
          .withIndex("by_status_and_created_at", (q) => q.eq("status", "pending_review"))
          .take(MAX_PENDING_REVIEW_ITEMS + 1),
        countPostsByStatusAndCreatedAt(ctx, "pending_review", 0),
      ]);

      const isTruncated = rows.length > MAX_PENDING_REVIEW_ITEMS;
      const posts = rows.slice(0, MAX_PENDING_REVIEW_ITEMS);
      const items = await decoratePosts(ctx, posts);
      const selectedPostId = items.find((item) => item._id === args.postId)?._id ?? items[0]?._id ?? null;
      const selectedIndex = selectedPostId ? items.findIndex((item) => item._id === selectedPostId) : -1;

      const payload = {
        items,
        selectedPostId,
        selectedIndex,
        totalCount,
        isTruncated,
      };

      logConvexEvent(component, "convex.posts.getPendingReview.succeeded", "DEBUG", {
        selected_post_id: selectedPostId ?? null,
        total_count: totalCount,
        visible_count: items.length,
        is_truncated: isTruncated,
      });
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.getPendingReview.failed", "ERROR", { reason });
      throw error;
    }
  },
});

export const getById = query({
  args: {
    post_id: v.id("posts"),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.getById.requested", "DEBUG", {
      post_id: args.post_id,
    });

    try {
      const existing = await ctx.db.get(args.post_id);
      if (!existing) {
        logConvexEvent(component, "convex.posts.getById.succeeded", "DEBUG", {
          post_id: args.post_id,
          found: false,
        });
        return null;
      }

      const [item] = await decoratePosts(ctx, [existing]);

      logConvexEvent(component, "convex.posts.getById.succeeded", "DEBUG", {
        post_id: args.post_id,
        found: true,
        status: item.status,
      });
      return item;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.getById.failed", "ERROR", {
        post_id: args.post_id,
        reason,
      });
      throw error;
    }
  },
});

export const getAll = query({
  args: {
    status: v.optional(statusValidator),
    category: v.optional(categoryValidator),
    target_channel: v.optional(v.string()),
    created_at_from: v.optional(v.number()),
    created_at_to: v.optional(v.number()),
    page: v.optional(v.number()),
    page_size: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const page = normalizePostsPage(args.page);
    const pageSize = normalizePostsPageSize(args.page_size);
    const targetChannel = normalizeTargetChannel(args.target_channel);

    logConvexEvent(component, "convex.posts.getAll.requested", "DEBUG", {
      status: args.status ?? null,
      category: args.category ?? null,
      target_channel: targetChannel ?? null,
      created_at_from: args.created_at_from ?? null,
      created_at_to: args.created_at_to ?? null,
      page,
      page_size: pageSize,
    });

    try {
      const skip = page * pageSize;
      const matchedPosts: Doc<"posts">[] = [];
      let totalCount = 0;

      for await (const post of listPostsForBrowser(ctx, {
        status: args.status,
        category: args.category,
        target_channel: targetChannel,
      })) {
        if (!matchesPostsFilters(post, {
          status: args.status,
          category: args.category,
          target_channel: targetChannel,
          created_at_from: args.created_at_from,
          created_at_to: args.created_at_to,
        })) {
          continue;
        }

        if (totalCount >= skip && matchedPosts.length < pageSize) {
          matchedPosts.push(post);
        }

        totalCount += 1;
      }

      const [items, targetChannels] = await Promise.all([decoratePosts(ctx, matchedPosts), collectTargetChannels(ctx)]);
      const payload = {
        items,
        page,
        pageSize,
        totalCount,
        totalPages: totalCount === 0 ? 1 : Math.ceil(totalCount / pageSize),
        hasPreviousPage: page > 0,
        hasNextPage: skip + items.length < totalCount,
        targetChannels,
      };

      logConvexEvent(component, "convex.posts.getAll.succeeded", "DEBUG", {
        result_count: payload.items.length,
        total_count: totalCount,
        page,
        page_size: pageSize,
      });
      return payload;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.getAll.failed", "ERROR", { reason });
      throw error;
    }
  },
});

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

export const updateContent = mutation({
  args: {
    post_id: v.id("posts"),
    generated_caption: v.string(),
    my_price: v.number(),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.updateContent.requested", "INFO", {
      post_id: args.post_id,
    });

    try {
      const existing = await getExistingPostOrThrow(ctx, args.post_id);
      if (existing.status !== "pending_review") {
        throw new Error("post must be pending_review before editing content.");
      }

      const generatedCaption = normalizeEditableCaption(args.generated_caption);
      const myPrice = normalizeEditablePrice(args.my_price);
      const patch = {
        generated_caption: generatedCaption,
        my_price: myPrice,
        caption_edited: existing.caption_edited || generatedCaption !== existing.generated_caption,
        price_edited: existing.price_edited || myPrice !== existing.my_price,
        updated_at: Date.now(),
      };

      await ctx.db.patch(args.post_id, patch);

      logConvexEvent(component, "convex.posts.updateContent.succeeded", "INFO", {
        post_id: args.post_id,
      });
      return {
        success: true,
        post_id: args.post_id,
        status: existing.status,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.updateContent.failed", "ERROR", {
        post_id: args.post_id,
        reason,
      });
      throw error;
    }
  },
});

export const decline = mutation({
  args: {
    post_id: v.id("posts"),
    decline_reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.decline.requested", "INFO", {
      post_id: args.post_id,
    });

    try {
      const existing = await getExistingPostOrThrow(ctx, args.post_id);
      if (existing.status !== "pending_review" && existing.status !== "declined") {
        throw new Error("post must be pending_review before declining.");
      }

      if (existing.status === "declined") {
        logConvexEvent(component, "convex.posts.decline.succeeded", "INFO", {
          post_id: args.post_id,
          status: existing.status,
        });
        return {
          success: true,
          post_id: args.post_id,
          status: existing.status,
        };
      }

      await ctx.db.patch(args.post_id, {
        status: "declined",
        decline_reason: normalizeDeclineReason(args.decline_reason),
        reviewed_at: Date.now(),
        updated_at: Date.now(),
      });

      logConvexEvent(component, "convex.posts.decline.succeeded", "INFO", {
        post_id: args.post_id,
        status: "declined",
      });
      return {
        success: true,
        post_id: args.post_id,
        status: "declined",
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.decline.failed", "ERROR", {
        post_id: args.post_id,
        reason,
      });
      throw error;
    }
  },
});

export const markPosted = mutation({
  args: {
    post_id: v.id("posts"),
    telegram_message_id: v.number(),
    facebook_post_id: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.markPosted.requested", "INFO", {
      post_id: args.post_id,
    });

    try {
      const existing = await getExistingPostOrThrow(ctx, args.post_id);
      if (existing.status !== "pending_review" && existing.status !== "posted") {
        throw new Error("post must be pending_review before marking posted.");
      }

      if (existing.status === "posted") {
        logConvexEvent(component, "convex.posts.markPosted.succeeded", "INFO", {
          post_id: args.post_id,
          status: existing.status,
        });
        return {
          success: true,
          post_id: args.post_id,
          status: existing.status,
          telegram_message_id: existing.telegram_message_id ?? args.telegram_message_id,
        };
      }

      const now = Date.now();
      await ctx.db.patch(args.post_id, {
        status: "posted",
        telegram_message_id: args.telegram_message_id,
        facebook_post_id: args.facebook_post_id,
        posted_at: now,
        reviewed_at: existing.reviewed_at ?? now,
        updated_at: now,
      });

      logConvexEvent(component, "convex.posts.markPosted.succeeded", "INFO", {
        post_id: args.post_id,
        status: "posted",
      });
      return {
        success: true,
        post_id: args.post_id,
        status: "posted",
        telegram_message_id: args.telegram_message_id,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.markPosted.failed", "ERROR", {
        post_id: args.post_id,
        reason,
      });
      throw error;
    }
  },
});

export const markPublishFailed = mutation({
  args: {
    post_id: v.id("posts"),
    telegram_message_id: v.number(),
    failure_reason: v.string(),
  },
  handler: async (ctx, args) => {
    logConvexEvent(component, "convex.posts.markPublishFailed.requested", "INFO", {
      post_id: args.post_id,
    });

    try {
      const existing = await getExistingPostOrThrow(ctx, args.post_id);
      if (existing.status === "posted") {
        logConvexEvent(component, "convex.posts.markPublishFailed.succeeded", "INFO", {
          post_id: args.post_id,
          status: existing.status,
        });
        return {
          success: true,
          post_id: args.post_id,
          status: existing.status,
          telegram_message_id: existing.telegram_message_id ?? args.telegram_message_id,
        };
      }

      if (existing.status !== "pending_review" && existing.status !== "failed") {
        throw new Error("post must be pending_review before recording a publish failure.");
      }

      const now = Date.now();
      await ctx.db.patch(args.post_id, {
        status: "failed",
        telegram_message_id: args.telegram_message_id,
        failure_reason: normalizeDeclineReason(args.failure_reason),
        reviewed_at: existing.reviewed_at ?? now,
        updated_at: now,
      });

      logConvexEvent(component, "convex.posts.markPublishFailed.succeeded", "INFO", {
        post_id: args.post_id,
        status: "failed",
      });
      return {
        success: true,
        post_id: args.post_id,
        status: "failed",
        telegram_message_id: args.telegram_message_id,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logConvexEvent(component, "convex.posts.markPublishFailed.failed", "ERROR", {
        post_id: args.post_id,
        reason,
      });
      throw error;
    }
  },
});
