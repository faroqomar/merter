import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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

const pricingTypeValidator = v.union(
  v.literal("fixed"),
  v.literal("percentage"),
  v.literal("same"),
);

export default defineSchema({
  posts: defineTable({
    source_channel: v.string(),
    source_message_id: v.number(),
    category: categoryValidator,
    target_channel: v.string(),
    flow_id: v.optional(v.id("flows")),
    photo_paths: v.array(v.string()),
    photo_count: v.number(),
    original_caption: v.string(),
    original_price: v.number(),
    price_found: v.boolean(),
    original_currency: v.string(),
    generated_caption: v.string(),
    my_price: v.number(),
    pricing_formula: v.string(),
    status: statusValidator,
    telegram_message_id: v.optional(v.number()),
    facebook_post_id: v.optional(v.string()),
    facebook_enabled: v.boolean(),
    catalog_included: v.boolean(),
    catalog_date: v.optional(v.string()),
    scraped_at: v.number(),
    posted_at: v.optional(v.number()),
    reviewed_at: v.optional(v.number()),
    caption_edited: v.boolean(),
    price_edited: v.boolean(),
    decline_reason: v.optional(v.string()),
    ai_failed: v.boolean(),
    failure_reason: v.optional(v.string()),
    created_at: v.number(),
    updated_at: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_status_and_created_at", ["status", "created_at"])
    .index("by_status_and_reviewed_at", ["status", "reviewed_at"])
    .index("by_category_and_created_at", ["category", "created_at"])
    .index("by_channel", ["source_channel"])
    .index("by_target_channel_and_created_at", ["target_channel", "created_at"])
    .index("by_created", ["created_at"])
    .index("by_scraped_at", ["scraped_at"])
    .index("by_source_msg", ["source_channel", "source_message_id"]),

  flows: defineTable({
    name: v.string(),
    source_channel: v.string(),
    target_channel: v.string(),
    category: categoryValidator,
    pricing_type: pricingTypeValidator,
    pricing_value: v.number(),
    ai_style_prompt: v.string(),
    facebook_enabled: v.boolean(),
    poll_interval_min: v.number(),
    is_active: v.boolean(),
    created_at: v.number(),
    updated_at: v.number(),
  })
    .index("by_source_channel", ["source_channel"])
    .index("by_source_channel_and_active", ["source_channel", "is_active"])
    .index("by_is_active", ["is_active"]),

  catalogs: defineTable({
    date: v.string(),
    pdf_path: v.string(),
    post_count: v.number(),
    by_category: v.object({
      casual: v.number(),
      dress: v.number(),
      home: v.number(),
      other: v.number(),
    }),
    sent_at: v.optional(v.number()),
    created_at: v.number(),
  })
    .index("by_date", ["date"])
    .index("by_created", ["created_at"]),

  settings: defineTable({
    key: v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),
});
