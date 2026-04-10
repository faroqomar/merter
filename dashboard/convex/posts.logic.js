const DEFAULT_STATUS = "scraped";
const DEFAULT_CATEGORY = "other";
const CREATE_ALLOWED_STATUSES = new Set(["scraped", "processing", "pending_review"]);
export const DEFAULT_POSTS_PAGE = 0;
export const DEFAULT_POSTS_PAGE_SIZE = 20;
export const MAX_POSTS_PAGE_SIZE = 50;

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

export function normalizeEditableCaption(value) {
  if (typeof value !== "string") {
    throw new Error("generated_caption must be a string.");
  }

  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("generated_caption must not be empty.");
  }

  return trimmed;
}

export function normalizeEditablePrice(value) {
  const numericValue = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numericValue)) {
    throw new Error("my_price must be a finite number.");
  }
  if (numericValue < 0) {
    throw new Error("my_price must be zero or greater.");
  }
  return Number(numericValue.toFixed(2));
}

export function normalizeDeclineReason(value) {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error("decline_reason must be a string when provided.");
  }
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function normalizePostsPageSize(value = DEFAULT_POSTS_PAGE_SIZE) {
  if (!Number.isFinite(value)) {
    return DEFAULT_POSTS_PAGE_SIZE;
  }
  return Math.min(MAX_POSTS_PAGE_SIZE, Math.max(1, Math.trunc(value)));
}

export function normalizePostsPage(value = DEFAULT_POSTS_PAGE) {
  if (!Number.isFinite(value)) {
    return DEFAULT_POSTS_PAGE;
  }
  return Math.max(0, Math.trunc(value));
}

export function matchesPostsFilters(post, filters = {}) {
  if (filters.status !== undefined && post.status !== filters.status) {
    return false;
  }
  if (filters.category !== undefined && post.category !== filters.category) {
    return false;
  }
  if (filters.target_channel !== undefined && post.target_channel !== filters.target_channel) {
    return false;
  }
  if (Number.isFinite(filters.created_at_from) && post.created_at < filters.created_at_from) {
    return false;
  }
  if (Number.isFinite(filters.created_at_to) && post.created_at > filters.created_at_to) {
    return false;
  }
  return true;
}

export function isApprovedOutcome(status) {
  return status === "approved" || status === "posted";
}
