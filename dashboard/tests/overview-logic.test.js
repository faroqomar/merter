import assert from "node:assert/strict";
import test from "node:test";

import {
  buildActivityLabels,
  buildApprovalTrendSeries,
  buildCategorySeries,
  buildPostsPerDaySeries,
  calculateApprovalRate,
  getLocalDayKey,
  getLocalDayWindowStart,
  normalizeRecentActivityLimit,
  shortenSourceIdentity,
} from "../convex/overview.logic.js";

test("normalizeRecentActivityLimit keeps the activity feed bounded", () => {
  assert.equal(normalizeRecentActivityLimit(), 10);
  assert.equal(normalizeRecentActivityLimit(0), 1);
  assert.equal(normalizeRecentActivityLimit(4.8), 4);
  assert.equal(normalizeRecentActivityLimit(999), 20);
});

test("getLocalDayKey respects browser timezone offsets", () => {
  const timestamp = Date.UTC(2026, 3, 9, 21, 30, 0);
  assert.equal(getLocalDayKey(timestamp, -180), "2026-04-10");
});

test("getLocalDayWindowStart returns the local midnight boundary", () => {
  const timestamp = Date.UTC(2026, 3, 9, 21, 30, 0);
  assert.equal(new Date(getLocalDayWindowStart(timestamp, -180)).toISOString(), "2026-04-09T21:00:00.000Z");
});

test("buildPostsPerDaySeries zero-fills empty days", () => {
  const now = Date.UTC(2026, 3, 10, 9, 0, 0);
  const posts = [
    { created_at: Date.UTC(2026, 3, 9, 10, 0, 0) },
    { created_at: Date.UTC(2026, 3, 9, 11, 0, 0) },
  ];

  const series = buildPostsPerDaySeries(posts, now, 0, 3);
  assert.deepEqual(series, [
    { date: "2026-04-08", count: 0 },
    { date: "2026-04-09", count: 2 },
    { date: "2026-04-10", count: 0 },
  ]);
});

test("buildCategorySeries keeps the planned category order stable", () => {
  const series = buildCategorySeries([{ category: "dress" }, { category: "dress" }, { category: "other" }]);

  assert.deepEqual(series, [
    { category: "casual", count: 0 },
    { category: "dress", count: 2 },
    { category: "home", count: 0 },
    { category: "other", count: 1 },
  ]);
});

test("buildApprovalTrendSeries separates approved and declined counts", () => {
  const now = Date.UTC(2026, 3, 10, 12, 0, 0);
  const series = buildApprovalTrendSeries(
    [
      { status: "posted", reviewed_at: Date.UTC(2026, 3, 9, 10, 0, 0) },
      { status: "declined", reviewed_at: Date.UTC(2026, 3, 9, 11, 0, 0) },
      { status: "approved", reviewed_at: Date.UTC(2026, 3, 10, 11, 0, 0) },
    ],
    now,
    0,
    2,
  );

  assert.deepEqual(series, [
    { date: "2026-04-09", approved: 1, declined: 1 },
    { date: "2026-04-10", approved: 1, declined: 0 },
  ]);
});

test("calculateApprovalRate returns null without reviewed rows", () => {
  assert.equal(calculateApprovalRate([]), null);
});

test("calculateApprovalRate counts posted rows as approved outcomes", () => {
  assert.equal(calculateApprovalRate([{ status: "posted" }, { status: "declined" }, { status: "approved" }]), 66.7);
});

test("buildActivityLabels prefers flow metadata over raw source ids", () => {
  assert.deepEqual(
    buildActivityLabels(
      { source_channel: "-1001234567890", target_channel: "@target" },
      { name: "Casual Turkey", target_channel: "@casual_target" },
    ),
    {
      sourceLabel: "Casual Turkey",
      targetLabel: "@casual_target",
    },
  );
});

test("shortenSourceIdentity abbreviates canonical Telegram peer ids", () => {
  assert.equal(shortenSourceIdentity("-1001234567890"), "-10012…7890");
});
