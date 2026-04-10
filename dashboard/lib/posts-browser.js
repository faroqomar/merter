export function applyPageSearch(items, searchTerm) {
  if (!Array.isArray(items)) {
    return [];
  }

  const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim().toLowerCase() : "";
  if (!normalizedSearch) {
    return items;
  }

  return items.filter((item) => {
    const haystacks = [
      item.original_caption,
      item.generated_caption,
      item.sourceLabel,
      item.targetLabel,
      item.pricing_formula,
      item.status,
    ];

    return haystacks.some((value) => typeof value === "string" && value.toLowerCase().includes(normalizedSearch));
  });
}

export function formatReviewStatusLabel(status) {
  if (typeof status !== "string") {
    return "unknown";
  }

  const normalized = status.trim().replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return normalized || "unknown";
}
