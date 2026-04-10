export const DEFAULT_ACTIVITY_LIMIT = 10;
export const MAX_ACTIVITY_LIMIT = 20;
export const DAY_MS = 24 * 60 * 60 * 1000;

const CATEGORY_ORDER = ["casual", "dress", "home", "other"];

export function isApprovedStatus(status) {
  return status === "approved" || status === "posted";
}

export function normalizeTimezoneOffsetMinutes(timezoneOffsetMinutes = 0) {
  return Number.isFinite(timezoneOffsetMinutes) ? timezoneOffsetMinutes : 0;
}

export function normalizeRecentActivityLimit(limit = DEFAULT_ACTIVITY_LIMIT) {
  if (!Number.isFinite(limit)) {
    return DEFAULT_ACTIVITY_LIMIT;
  }

  return Math.min(MAX_ACTIVITY_LIMIT, Math.max(1, Math.trunc(limit)));
}

/**
 * Applies a timezone offset using the JavaScript Date#getTimezoneOffset convention:
 * positive values mean minutes west of UTC, negative values mean minutes east of UTC.
 */
function toShiftedTimestamp(timestamp, timezoneOffsetMinutes) {
  return timestamp - normalizeTimezoneOffsetMinutes(timezoneOffsetMinutes) * 60 * 1000;
}

export function getLocalDayKey(timestamp, timezoneOffsetMinutes = 0) {
  const shiftedTimestamp = toShiftedTimestamp(timestamp, timezoneOffsetMinutes);
  const shiftedDate = new Date(Math.floor(shiftedTimestamp / DAY_MS) * DAY_MS);
  return shiftedDate.toISOString().slice(0, 10);
}

export function getLocalDayWindowStart(now = Date.now(), timezoneOffsetMinutes = 0, daysBack = 0) {
  const shiftedTimestamp = toShiftedTimestamp(now, timezoneOffsetMinutes);
  const shiftedDayStart = Math.floor(shiftedTimestamp / DAY_MS) * DAY_MS;
  return shiftedDayStart + normalizeTimezoneOffsetMinutes(timezoneOffsetMinutes) * 60 * 1000 - daysBack * DAY_MS;
}

export function buildRecentDayKeys(dayCount, now = Date.now(), timezoneOffsetMinutes = 0) {
  const keys = [];

  for (let index = dayCount - 1; index >= 0; index -= 1) {
    keys.push(getLocalDayKey(now - index * DAY_MS, timezoneOffsetMinutes));
  }

  return keys;
}

export function buildPostsPerDaySeries(posts, now = Date.now(), timezoneOffsetMinutes = 0, dayCount = 14) {
  const keys = buildRecentDayKeys(dayCount, now, timezoneOffsetMinutes);
  const counts = new Map(keys.map((key) => [key, 0]));

  for (const post of posts) {
    const key = getLocalDayKey(post.created_at, timezoneOffsetMinutes);
    if (counts.has(key)) {
      counts.set(key, counts.get(key) + 1);
    }
  }

  return keys.map((key) => ({ date: key, count: counts.get(key) ?? 0 }));
}

export function buildCategorySeries(posts) {
  const counts = new Map(CATEGORY_ORDER.map((category) => [category, 0]));

  for (const post of posts) {
    const category = CATEGORY_ORDER.includes(post.category) ? post.category : "other";
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }

  return CATEGORY_ORDER.map((category) => ({
    category,
    count: counts.get(category) ?? 0,
  }));
}

export function buildApprovalTrendSeries(posts, now = Date.now(), timezoneOffsetMinutes = 0, dayCount = 7) {
  const keys = buildRecentDayKeys(dayCount, now, timezoneOffsetMinutes);
  const buckets = new Map(keys.map((key) => [key, { approved: 0, declined: 0 }]));

  for (const post of posts) {
    if (!post.reviewed_at) {
      continue;
    }

    const key = getLocalDayKey(post.reviewed_at, timezoneOffsetMinutes);
    const bucket = buckets.get(key);
    if (!bucket) {
      continue;
    }

    if (isApprovedStatus(post.status)) {
      bucket.approved += 1;
    }
    else if (post.status === "declined") {
      bucket.declined += 1;
    }
  }

  return keys.map((key) => ({
    date: key,
    approved: buckets.get(key)?.approved ?? 0,
    declined: buckets.get(key)?.declined ?? 0,
  }));
}

export function calculateApprovalRate(reviewedPosts) {
  const approvedCount = reviewedPosts.filter((post) => isApprovedStatus(post.status)).length;
  const declinedCount = reviewedPosts.filter((post) => post.status === "declined").length;
  const total = approvedCount + declinedCount;

  if (total === 0) {
    return null;
  }

  return Math.round((approvedCount / total) * 1000) / 10;
}

export function shortenSourceIdentity(sourceChannel) {
  if (typeof sourceChannel !== "string" || sourceChannel.trim() === "") {
    return "Unknown source";
  }

  const trimmed = sourceChannel.trim();
  if (trimmed.length <= 12) {
    return trimmed;
  }

  return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`;
}

export function buildActivityLabels(post, flow) {
  return {
    sourceLabel: flow?.name || shortenSourceIdentity(post.source_channel),
    targetLabel: flow?.target_channel || post.target_channel || "Target pending",
  };
}
