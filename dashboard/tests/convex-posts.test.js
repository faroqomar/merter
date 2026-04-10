import assert from "node:assert/strict";
import test from "node:test";

import { emitConvexLog, logConvexEvent } from "../convex/logging.js";
import {
  buildCreateResult,
  buildSourceTupleKey,
  isApprovedOutcome,
  matchesPostsFilters,
  normalizeCreateArgs,
  normalizeDeclineReason,
  normalizeEditableCaption,
  normalizeEditablePrice,
  normalizePostsPage,
  normalizePostsPageSize,
} from "../convex/posts.logic.js";

test("buildSourceTupleKey keeps the dedupe boundary stable", () => {
  assert.equal(buildSourceTupleKey("@source", 12345), "@source\u000012345");
});

test("buildSourceTupleKey rejects missing values", () => {
  assert.throws(() => buildSourceTupleKey(undefined, 12345), /missing sourceChannel/);
  assert.throws(() => buildSourceTupleKey("@source", null), /missing sourceMessageId/);
});

test("normalizeCreateArgs fills Phase 1-safe defaults", () => {
  const now = 1712534400000;
  const record = normalizeCreateArgs(
    {
      source_channel: "@source",
      source_message_id: 12345,
      photo_paths: ["/tmp/photo_1.jpg"],
      original_caption: "sample caption",
      original_price: 25,
      price_found: true,
      original_currency: "USD",
    },
    now,
  );

  assert.equal(record.status, "scraped");
  assert.equal(record.category, "other");
  assert.equal(record.photo_count, 1);
  assert.equal(record.ai_failed, false);
  assert.equal(record.catalog_included, false);
  assert.equal(record.scraped_at, now);
  assert.equal(record.created_at, now);
  assert.equal(record.updated_at, now);
});

test("normalizeCreateArgs rejects end-state create statuses", () => {
  const now = 1712534400000;
  assert.throws(
    () =>
      normalizeCreateArgs({
        source_channel: "@source",
        source_message_id: 12345,
        photo_paths: ["/tmp/photo_1.jpg"],
        original_caption: "sample caption",
        original_price: 25,
        price_found: true,
        original_currency: "USD",
        status: "posted",
      }, now),
    /status must be one of scraped, processing, or pending_review/,
  );
});

test("normalizeCreateArgs rejects missing source tuple values", () => {
  const now = 1712534400000;
  assert.throws(
    () =>
      normalizeCreateArgs({
        source_channel: "   ",
        source_message_id: 12345,
        photo_paths: ["/tmp/photo_1.jpg"],
        original_caption: "sample caption",
        original_price: 25,
        price_found: true,
        original_currency: "USD",
      }, now),
    /source_channel must be a non-empty string/,
  );

  assert.throws(
    () =>
      normalizeCreateArgs({
        source_channel: "@source",
        source_message_id: Number.NaN,
        photo_paths: ["/tmp/photo_1.jpg"],
        original_caption: "sample caption",
        original_price: 25,
        price_found: true,
        original_currency: "USD",
      }, now),
    /source_message_id must be a finite number/,
  );
});

test("normalizeCreateArgs rejects empty photo lists", () => {
  const now = 1712534400000;
  assert.throws(
    () =>
      normalizeCreateArgs({
        source_channel: "@source",
        source_message_id: 12345,
        photo_paths: [],
        original_caption: "sample caption",
        original_price: 25,
        price_found: true,
        original_currency: "USD",
      }, now),
    /photo_paths must contain at least one item/,
  );
});

test("buildCreateResult keeps the save response shape stable", () => {
  const result = buildCreateResult({
    postId: "post_123",
    status: "pending_review",
    aiFailed: true,
    failureReason: "gemini_http_error",
    deduped: false,
  });

  assert.deepEqual(result, {
    success: true,
    deduped: false,
    post_id: "post_123",
    status: "pending_review",
    ai_failed: true,
    failure_reason: "gemini_http_error",
  });
});

test("normalizeEditableCaption trims user edits and rejects blanks", () => {
  assert.equal(normalizeEditableCaption("  Sale-ready caption  "), "Sale-ready caption");
  assert.throws(() => normalizeEditableCaption("   "), /must not be empty/);
});

test("normalizeEditablePrice keeps values finite and non-negative", () => {
  assert.equal(normalizeEditablePrice(27.456), 27.46);
  assert.equal(normalizeEditablePrice("12.5"), 12.5);
  assert.throws(() => normalizeEditablePrice(Number.NaN), /finite number/);
  assert.throws(() => normalizeEditablePrice(Number.POSITIVE_INFINITY), /finite number/);
  assert.throws(() => normalizeEditablePrice(Number.NEGATIVE_INFINITY), /finite number/);
  assert.throws(() => normalizeEditablePrice(-1), /zero or greater/);
});

test("normalizeDeclineReason trims optional decline text", () => {
  assert.equal(normalizeDeclineReason("  duplicate item  "), "duplicate item");
  assert.equal(normalizeDeclineReason("   "), undefined);
});

test("posts pagination helpers stay bounded", () => {
  assert.equal(normalizePostsPage(undefined), 0);
  assert.equal(normalizePostsPage(4.8), 4);
  assert.equal(normalizePostsPage(-1), 0);
  assert.equal(normalizePostsPageSize(undefined), 20);
  assert.equal(normalizePostsPageSize(999), 50);
  assert.equal(normalizePostsPageSize(0), 1);
});

test("matchesPostsFilters applies the supported Phase 5 filters", () => {
  const post = {
    status: "pending_review",
    category: "dress",
    target_channel: "@target",
    created_at: Date.UTC(2026, 3, 10, 12, 0, 0),
  };

  assert.equal(matchesPostsFilters(post, {}), true);
  assert.equal(matchesPostsFilters(post, { status: "pending_review" }), true);
  assert.equal(matchesPostsFilters(post, { status: "declined" }), false);
  assert.equal(matchesPostsFilters(post, { category: "dress" }), true);
  assert.equal(matchesPostsFilters(post, { category: "casual" }), false);
  assert.equal(matchesPostsFilters(post, { target_channel: "@target" }), true);
  assert.equal(matchesPostsFilters(post, { target_channel: "@other" }), false);
  assert.equal(matchesPostsFilters(post, { target_channel: "" }), false);
  assert.equal(matchesPostsFilters(post, { created_at_from: Date.UTC(2026, 3, 10, 11, 0, 0) }), true);
  assert.equal(matchesPostsFilters(post, { created_at_to: Date.UTC(2026, 3, 10, 11, 0, 0) }), false);
  assert.equal(
    matchesPostsFilters(post, {
      status: "pending_review",
      category: "dress",
      target_channel: "@target",
      created_at_from: Date.UTC(2026, 3, 10, 11, 0, 0),
      created_at_to: Date.UTC(2026, 3, 10, 13, 0, 0),
    }),
    true,
  );
  assert.equal(
    matchesPostsFilters(post, {
      status: "pending_review",
      category: "dress",
      target_channel: "@other",
      created_at_from: Date.UTC(2026, 3, 10, 11, 0, 0),
      created_at_to: Date.UTC(2026, 3, 10, 13, 0, 0),
    }),
    false,
  );
});

test("isApprovedOutcome treats posted rows as approved review outcomes", () => {
  assert.equal(isApprovedOutcome("posted"), true);
  assert.equal(isApprovedOutcome("approved"), true);
  assert.equal(isApprovedOutcome("declined"), false);
});

test("emitConvexLog returns structured log records", () => {
  const record = emitConvexLog("convex.posts", "convex.posts.create.requested", "INFO", {
    source_channel: "@source",
    source_message_id: 12345,
  });

  assert.equal(record.component, "convex.posts");
  assert.equal(record.event, "convex.posts.create.requested");
  assert.equal(record.level, "INFO");
  assert.equal(record.source_channel, "@source");
  assert.equal(record.source_message_id, 12345);
  assert.equal(typeof record.timestamp, "string");
});

test("emitConvexLog preserves reserved fields", () => {
  const record = emitConvexLog("convex.posts", "convex.posts.create.requested", "INFO", {
    component: "override",
    event: "override",
    level: "ERROR",
    timestamp: "override",
  });

  assert.equal(record.component, "convex.posts");
  assert.equal(record.event, "convex.posts.create.requested");
  assert.equal(record.level, "INFO");
  assert.notEqual(record.timestamp, "override");
});

test("logConvexEvent writes a structured JSON line", () => {
  const logged = [];
  const originalLog = console.log;
  console.log = (value) => logged.push(value);

  try {
    const record = logConvexEvent("convex.posts", "convex.posts.create.succeeded", "INFO", {
      post_id: "post_123",
      status: "pending_review",
    });

    assert.equal(record.post_id, "post_123");
    assert.equal(logged.length, 1);

    const payload = JSON.parse(logged[0]);
    assert.equal(payload.component, "convex.posts");
    assert.equal(payload.event, "convex.posts.create.succeeded");
    assert.equal(payload.level, "INFO");
    assert.equal(payload.post_id, "post_123");
    assert.equal(payload.status, "pending_review");
  } finally {
    console.log = originalLog;
  }
});
