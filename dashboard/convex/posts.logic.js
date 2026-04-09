const DEFAULT_STATUS = "scraped";
const DEFAULT_CATEGORY = "other";
const CREATE_ALLOWED_STATUSES = new Set(["scraped", "processing", "pending_review"]);

export function buildSourceTupleKey(sourceChannel, sourceMessageId) {
  if (sourceChannel === undefined || sourceChannel === null) {
    throw new TypeError("buildSourceTupleKey: missing sourceChannel");
  }
  if (sourceMessageId === undefined || sourceMessageId === null) {
    throw new TypeError("buildSourceTupleKey: missing sourceMessageId");
  }
  return `${sourceChannel}\u0000${sourceMessageId}`;
}

function normalizeSourceTuple(args) {
  const sourceChannel = typeof args.source_channel === "string" ? args.source_channel.trim() : "";
  if (!sourceChannel) {
    throw new Error("source_channel must be a non-empty string.");
  }

  if (!Number.isFinite(args.source_message_id)) {
    throw new Error("source_message_id must be a finite number.");
  }

  return {
    source_channel: sourceChannel,
    source_message_id: args.source_message_id,
  };
}

export function normalizeCreateArgs(args, now = Date.now()) {
  const sourceTuple = normalizeSourceTuple(args);

  if (!Array.isArray(args.photo_paths) || args.photo_paths.length === 0) {
    throw new Error("photo_paths must contain at least one item.");
  }

  if (args.photo_count !== undefined && args.photo_count !== args.photo_paths.length) {
    throw new Error("photo_count must match photo_paths length.");
  }
  const photoCount = args.photo_count ?? args.photo_paths.length;

  const status = args.status ?? DEFAULT_STATUS;
  if (!CREATE_ALLOWED_STATUSES.has(status)) {
    throw new Error("status must be one of scraped, processing, or pending_review.");
  }

  return {
    source_channel: sourceTuple.source_channel,
    source_message_id: sourceTuple.source_message_id,
    category: args.category ?? DEFAULT_CATEGORY,
    target_channel: args.target_channel ?? "",
    flow_id: args.flow_id,
    photo_paths: args.photo_paths,
    photo_count: photoCount,
    original_caption: args.original_caption,
    original_price: args.original_price,
    price_found: args.price_found,
    original_currency: args.original_currency,
    generated_caption: args.generated_caption ?? "",
    my_price: args.my_price ?? 0,
    pricing_formula: args.pricing_formula ?? "",
    status,
    telegram_message_id: args.telegram_message_id,
    facebook_post_id: args.facebook_post_id,
    facebook_enabled: args.facebook_enabled ?? false,
    catalog_included: args.catalog_included ?? false,
    catalog_date: args.catalog_date,
    scraped_at: args.scraped_at ?? now,
    posted_at: args.posted_at,
    reviewed_at: args.reviewed_at,
    caption_edited: args.caption_edited ?? false,
    price_edited: args.price_edited ?? false,
    decline_reason: args.decline_reason,
    ai_failed: args.ai_failed ?? false,
    failure_reason: args.failure_reason,
    created_at: now,
    updated_at: now,
  };
}

export function buildCreateResult({ postId, status, aiFailed, failureReason, deduped }) {
  return {
    success: true,
    deduped,
    post_id: postId,
    status,
    ai_failed: aiFailed,
    failure_reason: failureReason,
  };
}
