export function buildReviewDraft(post) {
  return {
    generated_caption: post?.generated_caption ?? "",
    my_price: typeof post?.my_price === "number" ? String(post.my_price) : "0",
  };
}

export function normalizeDraftPrice(rawValue) {
  if (typeof rawValue !== "string") {
    return Number.NaN;
  }

  const normalized = rawValue.trim().replaceAll(",", ".");
  if (!normalized) {
    return Number.NaN;
  }

  return Number(normalized);
}

export function hasReviewChanges(post, draft) {
  if (!post) {
    return false;
  }

  return (
    draft.generated_caption.trim() !== (post.generated_caption ?? "").trim() ||
    normalizeDraftPrice(draft.my_price) !== Number(post.my_price ?? 0)
  );
}

export function getApproveBlockedReason({ draft, hasPublishWebhook, isPublishing }) {
  const safeDraft = typeof draft === "object" && draft !== null ? draft : {};
  const caption = typeof safeDraft.generated_caption === "string" ? safeDraft.generated_caption : "";
  const rawPrice = typeof safeDraft.my_price === "string" ? safeDraft.my_price : "";

  if (isPublishing) {
    return "Publish in progress.";
  }

  if (!hasPublishWebhook) {
    return "Publish webhook is not configured.";
  }

  if (!caption.trim()) {
    return "Caption is required before approval.";
  }

  const price = normalizeDraftPrice(rawPrice);
  if (!Number.isFinite(price) || price <= 0) {
    return "Enter a price greater than zero before approval.";
  }

  return null;
}

export function getSelectedReviewItem(items, selectedPostId) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  return items.find((item) => item._id === selectedPostId) ?? items[0];
}
