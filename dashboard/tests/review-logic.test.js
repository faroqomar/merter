import assert from "node:assert/strict";
import test from "node:test";

import {
  buildReviewDraft,
  getApproveBlockedReason,
  getSelectedReviewItem,
  hasReviewChanges,
  normalizeDraftPrice,
} from "../lib/review-logic.js";

test("buildReviewDraft seeds editable values from a post", () => {
  assert.deepEqual(buildReviewDraft({ generated_caption: "Ready", my_price: 27.5 }), {
    generated_caption: "Ready",
    my_price: "27.5",
  });
});

test("normalizeDraftPrice supports commas and blanks", () => {
  assert.equal(normalizeDraftPrice("27,5"), 27.5);
  assert.ok(Number.isNaN(normalizeDraftPrice("   ")));
});

test("hasReviewChanges detects caption or price edits", () => {
  const post = { generated_caption: "Caption", my_price: 27 };
  assert.equal(hasReviewChanges(post, { generated_caption: "Caption", my_price: "27" }), false);
  assert.equal(hasReviewChanges(post, { generated_caption: "Changed", my_price: "27" }), true);
  assert.equal(hasReviewChanges(post, { generated_caption: "Caption", my_price: "28" }), true);
});

test("getApproveBlockedReason enforces publish prerequisites", () => {
  assert.equal(
    getApproveBlockedReason({
      draft: { generated_caption: "Caption", my_price: "27" },
      hasPublishWebhook: true,
      isPublishing: false,
    }),
    null,
  );

  assert.match(
    getApproveBlockedReason({
      draft: { generated_caption: "Caption", my_price: "27" },
      hasPublishWebhook: false,
      isPublishing: false,
    }),
    /webhook/,
  );

  assert.match(
    getApproveBlockedReason({
      draft: { generated_caption: " ", my_price: "27" },
      hasPublishWebhook: true,
      isPublishing: false,
    }),
    /Caption is required/,
  );

  assert.match(
    getApproveBlockedReason({
      draft: { generated_caption: "Caption", my_price: "0" },
      hasPublishWebhook: true,
      isPublishing: false,
    }),
    /greater than zero/,
  );

  assert.match(
    getApproveBlockedReason({
      draft: { generated_caption: "Caption", my_price: "27" },
      hasPublishWebhook: true,
      isPublishing: true,
    }),
    /publish/i,
  );
});

test("getSelectedReviewItem falls back to the first pending row", () => {
  const items = [{ _id: "a" }, { _id: "b" }];
  assert.deepEqual(getSelectedReviewItem(items, "b"), { _id: "b" });
  assert.deepEqual(getSelectedReviewItem(items, "missing"), { _id: "a" });
  assert.equal(getSelectedReviewItem([], "a"), null);
});
