import assert from "node:assert/strict";
import test from "node:test";

import { emitConvexLog, logConvexEvent } from "../convex/logging.js";
import { buildCreateResult, buildSourceTupleKey, normalizeCreateArgs } from "../convex/posts.logic.js";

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
