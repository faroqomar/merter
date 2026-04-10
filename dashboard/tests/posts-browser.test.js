import assert from "node:assert/strict";
import test from "node:test";

import { applyPageSearch, formatReviewStatusLabel } from "../lib/posts-browser.js";

test("applyPageSearch filters the current page by caption and labels", () => {
  const items = [
    {
      original_caption: "Soft dress set",
      generated_caption: "Elegant evening set",
      sourceLabel: "Turkey Dress",
      targetLabel: "@dresses",
      pricing_formula: "fixed+5",
      status: "pending_review",
    },
    {
      original_caption: "Home wear",
      generated_caption: "Cozy family set",
      sourceLabel: "Turkey Home",
      targetLabel: "@home",
      pricing_formula: "same",
      status: "posted",
    },
  ];

  assert.equal(applyPageSearch(items, "cozy").length, 1, "should return 1 result for query 'cozy'");
  assert.equal(applyPageSearch(items, "Cozy").length, 1, "should match mixed-case query 'Cozy'");
  assert.equal(applyPageSearch(items, "COZY").length, 1, "should match uppercase query 'COZY'");
  assert.equal(applyPageSearch(items, "@dresses").length, 1, "should return 1 result for query '@dresses'");
  assert.equal(applyPageSearch(items, "@Dresses").length, 1, "should match mixed-case query '@Dresses'");
  assert.equal(applyPageSearch(items, "missing").length, 0, "should return 0 results for missing query");
  assert.equal(applyPageSearch(items, "").length, 2, "should return all items for empty query");
  assert.equal(applyPageSearch(undefined, "cozy").length, 0, "should treat missing items as an empty list");
});

test("formatReviewStatusLabel turns underscores into readable labels", () => {
  assert.equal(formatReviewStatusLabel("pending_review"), "pending review");
  assert.equal(formatReviewStatusLabel(""), "unknown");
  assert.equal(formatReviewStatusLabel(null), "unknown");
  assert.equal(formatReviewStatusLabel(undefined), "unknown");
  assert.equal(formatReviewStatusLabel("needs__review"), "needs review");
  assert.equal(formatReviewStatusLabel("_draft_"), "draft");
  assert.equal(formatReviewStatusLabel("in review"), "in review");
  assert.equal(formatReviewStatusLabel("PENDING_REVIEW"), "pending review");
});
