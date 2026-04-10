"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2, Save, X } from "lucide-react";

import { useDashboardConfig } from "@/app/providers";
import Panel from "@/components/panel";
import StatusPill from "@/components/status-pill";
import { api } from "@/convex/_generated/api";
import { logDashboardEvent } from "@/lib/dashboard-logging";
import { buildReviewDraft, getApproveBlockedReason, getSelectedReviewItem, hasReviewChanges, normalizeDraftPrice } from "@/lib/review-logic";

function toneForStatus(status) {
  switch (status) {
    case "pending_review":
      return "pending";
    case "posted":
      return "success";
    case "declined":
      return "danger";
    default:
      return "neutral";
  }
}

function mediaUrl(path) {
  return `/api/media?path=${encodeURIComponent(path)}`;
}

function isEditableEventTarget(target) {
  const tagName = target instanceof HTMLElement ? target.tagName : "";
  return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || target?.isContentEditable === true;
}

function Toast({ toast, onDismiss }) {
  if (!toast) {
    return null;
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <div
        className={`min-w-[260px] rounded-2xl border px-4 py-3 shadow-panel ${
          toast.tone === "danger"
            ? "border-accent-danger/20 bg-panel text-accent-danger"
            : "border-accent-success/20 bg-panel text-accent-success"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-semibold">{toast.message}</p>
          <button type="button" className="text-xs text-text-muted" onClick={onDismiss}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewConfigurationState({ hasPublishWebhook }) {
  return (
    <Panel className="p-6 sm:p-8">
      <div className="max-w-3xl space-y-4">
        <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Configuration Required</p>
        <h1 className="text-3xl font-semibold text-text-strong">Connect Convex before the review queue can load real posts.</h1>
        <p className="text-sm leading-7 text-text-muted">
          The Phase 5 review workflow subscribes to live Convex data. Set `NEXT_PUBLIC_CONVEX_URL` or expose `CONVEX_URL` through the
          dashboard runtime, then restart the Next.js dev server.
        </p>
        {!hasPublishWebhook ? (
          <p className="text-sm leading-7 text-text-muted">
            Approve also needs the server-side `N8N_PUBLISH_WEBHOOK`, but you can leave that for after Convex is connected.
          </p>
        ) : null}
      </div>
    </Panel>
  );
}

function ReviewLoadingState() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel className="h-[720px] animate-pulse bg-muted/70" />
      <Panel className="h-[720px] animate-pulse bg-muted/70" />
    </div>
  );
}

function QueueEmptyState() {
  return (
    <Panel className="p-8">
      <div className="max-w-2xl space-y-4">
        <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Queue Empty</p>
        <h1 className="text-3xl font-semibold text-text-strong">There are no pending review items right now.</h1>
        <p className="text-sm leading-7 text-text-muted">
          New posts will appear here as soon as Flow 1 writes them into Convex with `status = pending_review`.
        </p>
        <Link href="/" className="inline-flex items-center rounded-full border border-border-soft bg-muted px-4 py-2 text-sm font-semibold">
          Back to Overview
        </Link>
      </div>
    </Panel>
  );
}

function ReviewDataView({ requestedPostId }) {
  const router = useRouter();
  const { hasPublishWebhook } = useDashboardConfig();
  const queryArgs = useMemo(() => (requestedPostId ? { postId: requestedPostId } : {}), [requestedPostId]);
  const queue = useQuery(api.posts.getPendingReview, queryArgs);
  const saveMutation = useMutation(api.posts.updateContent);
  const declineMutation = useMutation(api.posts.decline);

  const [draft, setDraft] = useState({ generated_caption: "", my_price: "0" });
  const [declineReason, setDeclineReason] = useState("");
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [inlineError, setInlineError] = useState(null);
  const [toast, setToast] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const lastSeededPostIdRef = useRef(null);

  const selectedPost = useMemo(() => {
    if (!queue) {
      return null;
    }
    return getSelectedReviewItem(queue.items, queue.selectedPostId);
  }, [queue]);
  const hasChanges = selectedPost ? hasReviewChanges(selectedPost, draft) : false;
  const approveBlockedReason = getApproveBlockedReason({
    draft,
    hasPublishWebhook,
    isPublishing,
  });
  const activePhotoPath = selectedPost?.photo_paths?.[activePhotoIndex] ?? selectedPost?.photo_paths?.[0] ?? null;
  const activePhotoCountLabel = selectedPost
    ? `${Math.min(activePhotoIndex + 1, selectedPost.photo_paths.length)} / ${selectedPost.photo_paths.length}`
    : "0 / 0";
  const isBusy = isSaving || isDeclining || isPublishing;

  useEffect(() => {
    if (!selectedPost) {
      lastSeededPostIdRef.current = null;
      return;
    }

    if (lastSeededPostIdRef.current === selectedPost._id) {
      return;
    }

    lastSeededPostIdRef.current = selectedPost._id;
    setDraft(buildReviewDraft(selectedPost));
    setDeclineReason(selectedPost.decline_reason ?? "");
    setActivePhotoIndex(0);
    setInlineError(null);
  }, [selectedPost]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const handleSave = useCallback(async () => {
    if (!selectedPost || !hasChanges || isBusy) {
      return;
    }

    const draftPrice = normalizeDraftPrice(draft.my_price);
    if (!Number.isFinite(draftPrice) || draftPrice < 0) {
      const reason = "Enter a valid price before saving.";
      setInlineError(reason);
      setToast({ tone: "danger", message: reason });
      return;
    }

    logDashboardEvent("dashboard.review", "dashboard.review.save.clicked", "INFO", {
      post_id: selectedPost._id,
    });

    setInlineError(null);
    setIsSaving(true);
    try {
      await saveMutation({
        post_id: selectedPost._id,
        generated_caption: draft.generated_caption.trim(),
        my_price: draftPrice,
      });
      logDashboardEvent("dashboard.review", "dashboard.review.save.succeeded", "INFO", {
        post_id: selectedPost._id,
      });
      setToast({ tone: "success", message: "Changes saved to the review queue." });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logDashboardEvent("dashboard.review", "dashboard.review.save.failed", "ERROR", {
        post_id: selectedPost._id,
        reason,
      });
      setInlineError(reason);
      setToast({ tone: "danger", message: "Save failed. Keep editing and retry." });
    } finally {
      setIsSaving(false);
    }
  }, [draft.generated_caption, draft.my_price, hasChanges, isBusy, saveMutation, selectedPost]);

  const handleDecline = useCallback(async () => {
    if (!selectedPost || isBusy) {
      return;
    }

    logDashboardEvent("dashboard.review", "dashboard.review.decline.clicked", "INFO", {
      post_id: selectedPost._id,
    });

    setInlineError(null);
    setIsDeclining(true);
    try {
      await declineMutation({
        post_id: selectedPost._id,
        decline_reason: declineReason.trim() || undefined,
      });
      logDashboardEvent("dashboard.review", "dashboard.review.decline.succeeded", "INFO", {
        post_id: selectedPost._id,
        status: "declined",
      });
      setToast({ tone: "success", message: "Post declined and removed from the queue." });
      router.replace("/review", { scroll: false });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logDashboardEvent("dashboard.review", "dashboard.review.decline.failed", "ERROR", {
        post_id: selectedPost._id,
        reason,
      });
      setInlineError(reason);
      setToast({ tone: "danger", message: "Decline failed. The post stayed in queue." });
    } finally {
      setIsDeclining(false);
    }
  }, [declineMutation, declineReason, isBusy, router, selectedPost]);

  const handleApprove = useCallback(async () => {
    if (!selectedPost || isBusy || approveBlockedReason) {
      return;
    }

    logDashboardEvent("dashboard.review", "dashboard.review.approve.clicked", "INFO", {
      post_id: selectedPost._id,
    });

    setInlineError(null);
    setIsPublishing(true);

    try {
      const myPrice = normalizeDraftPrice(draft.my_price);

      if (hasChanges) {
        await saveMutation({
          post_id: selectedPost._id,
          generated_caption: draft.generated_caption.trim(),
          my_price: myPrice,
        });
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
      let response;

      try {
        response = await fetch("/api/publish-post", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            post_id: selectedPost._id,
            target_channel: selectedPost.target_channel,
            photo_paths: selectedPost.photo_paths,
            caption: draft.generated_caption.trim(),
            my_price: myPrice,
            facebook_enabled: selectedPost.facebook_enabled,
            flow_id: selectedPost.flow_id ?? undefined,
          }),
          signal: controller.signal,
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          const timeoutError = new Error("publish request timed out");
          timeoutError.name = "publish_timeout";
          throw timeoutError;
        }
        throw error;
      } finally {
        window.clearTimeout(timeoutId);
      }

      let payload;
      try {
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.toLowerCase().includes("application/json")) {
          const snippet = (await response.text()).slice(0, 200);
          throw new Error(`non-JSON response from webhook (${response.status}): ${snippet}`);
        }
        const rawPayload = await response.text();
        payload = rawPayload ? JSON.parse(rawPayload) : {};
      } catch (error) {
        if (error instanceof Error && error.message.startsWith("non-JSON response from webhook")) {
          throw error;
        }
        const snippet = error instanceof Error ? error.message : "";
        throw new Error(`non-JSON response from webhook (${response.status}): ${snippet}`);
      }

      if (!response.ok || !payload.success) {
        if (payload.error === "partial_failure") {
          const error = new Error("Telegram published, but Convex could not finalize the post. Do not retry until the row is reconciled.");
          error.name = "partial_failure";
          throw error;
        }
        throw new Error(payload.reason || payload.error || `publish_failed_${response.status}`);
      }

      logDashboardEvent("dashboard.review", "dashboard.review.approve.succeeded", "INFO", {
        post_id: selectedPost._id,
        status: payload.status ?? "posted",
      });
      setToast({ tone: "success", message: `Posted to ${selectedPost.targetLabel}.` });
      router.replace("/review", { scroll: false });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown_error";
      logDashboardEvent("dashboard.review", "dashboard.review.approve.failed", "ERROR", {
        post_id: selectedPost._id,
        reason,
      });
      setInlineError(reason);
      setToast({ tone: "danger", message: "Publish failed. The post stayed in review." });
    } finally {
      setIsPublishing(false);
    }
  }, [
    approveBlockedReason,
    draft.generated_caption,
    draft.my_price,
    hasChanges,
    isBusy,
    router,
    saveMutation,
    selectedPost,
  ]);

  useEffect(() => {
    if (!queue || !selectedPost) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (isEditableEventTarget(event.target)) {
        return;
      }

      if (event.key === "ArrowLeft" && queue.selectedIndex > 0) {
        event.preventDefault();
        const previous = queue.items[queue.selectedIndex - 1];
        router.replace(`/review?postId=${previous._id}`, { scroll: false });
      } else if (event.key === "ArrowRight" && queue.selectedIndex < queue.items.length - 1) {
        event.preventDefault();
        const next = queue.items[queue.selectedIndex + 1];
        router.replace(`/review?postId=${next._id}`, { scroll: false });
      } else if (event.key === "a" || event.key === "A") {
        event.preventDefault();
        void handleApprove();
      } else if (event.key === "d" || event.key === "D") {
        event.preventDefault();
        void handleDecline();
      } else if ((event.key === "e" || event.key === "E") && document.activeElement?.tagName !== "TEXTAREA") {
        event.preventDefault();
        document.getElementById("review-generated-caption")?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleApprove, handleDecline, queue, router, selectedPost]);

  if (queue === undefined) {
    return <ReviewLoadingState />;
  }

  if (!selectedPost) {
    return <QueueEmptyState />;
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-2">
            <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Review Queue</p>
            <h1 className="text-3xl font-semibold text-text-strong">Compare the source post, adjust the final copy, then publish safely.</h1>
            <p className="text-sm leading-6 text-text-muted">
              Post {queue.selectedIndex + 1} of {queue.totalCount}
              {queue.isTruncated ? " (showing the first 100 pending items)." : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill label={selectedPost.status.replace(/_/g, " ")} tone={toneForStatus(selectedPost.status)} />
            {selectedPost.ai_failed ? <StatusPill label="AI fallback" tone="pending" /> : <StatusPill label="AI ready" tone="success" />}
            {!hasPublishWebhook ? <StatusPill label="Publish webhook missing" tone="danger" /> : null}
          </div>
        </div>

        {inlineError ? (
          <Panel className="border-accent-danger/20 bg-accent-danger/5 p-4">
            <div className="flex items-start gap-3 text-sm text-accent-danger">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{inlineError}</p>
            </div>
          </Panel>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-2">
          <Panel className="overflow-hidden">
            <div className="border-b border-border-soft bg-muted px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Source Post</p>
                  <h2 className="text-xl font-semibold text-text-strong">{selectedPost.sourceLabel}</h2>
                </div>
                <StatusPill label={selectedPost.category} tone="info" />
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-text-muted">
                <span>Scraped {formatDistanceToNowStrict(selectedPost.scraped_at, { addSuffix: true })}</span>
                <span>{selectedPost.photo_count} photos</span>
              </div>
            </div>

            <div className="space-y-5 p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Source Photos</p>
                  <span className="text-xs text-text-muted">{activePhotoCountLabel}</span>
                </div>
                <div className="aspect-[4/5] overflow-hidden rounded-2xl border border-border-soft bg-muted">
                  {activePhotoPath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(activePhotoPath)} alt={selectedPost.sourceLabel} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-text-muted">No image</div>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {selectedPost.photo_paths.map((photoPath, index) => (
                    <button
                      key={photoPath}
                      type="button"
                      onClick={() => setActivePhotoIndex(index)}
                      className={`aspect-square overflow-hidden rounded-xl border ${
                        activePhotoIndex === index ? "border-accent-primary bg-accent-primary/10" : "border-border-soft bg-muted"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mediaUrl(photoPath)} alt={`${selectedPost.sourceLabel} ${index + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Original Caption</p>
                <div className="rounded-2xl border border-border-soft bg-muted p-4 text-sm leading-7 text-text-strong whitespace-pre-wrap">
                  {selectedPost.original_caption || "No source caption was captured."}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-border-soft bg-muted p-4">
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Original Price</p>
                  <p className="mt-2 text-lg font-semibold text-text-strong">
                    {selectedPost.price_found ? `${selectedPost.original_currency} ${selectedPost.original_price}` : "Not detected"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border-soft bg-muted p-4">
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Target</p>
                  <p className="mt-2 text-lg font-semibold text-text-strong">{selectedPost.targetLabel}</p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="border-b border-border-soft bg-panel px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Final Post</p>
                  <h2 className="text-xl font-semibold text-text-strong">{selectedPost.targetLabel}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill label={selectedPost.facebook_enabled ? "Facebook on" : "Telegram only"} tone="neutral" />
                  {selectedPost.caption_edited ? <StatusPill label="Caption edited" tone="info" /> : null}
                  {selectedPost.price_edited ? <StatusPill label="Price edited" tone="info" /> : null}
                </div>
              </div>
            </div>

            <div className="space-y-5 p-5">
              {selectedPost.ai_failed ? (
                <div className="rounded-2xl border border-accent-pending/20 bg-accent-pending/10 p-4 text-sm text-accent-pending">
                  AI generation failed during Flow 1. Edit the caption manually before approval.
                  {selectedPost.failure_reason ? ` (${selectedPost.failure_reason})` : ""}
                </div>
              ) : null}

              {!selectedPost.price_found || normalizeDraftPrice(draft.my_price) <= 0 ? (
                <div className="rounded-2xl border border-accent-pending/20 bg-accent-pending/10 p-4 text-sm text-accent-pending">
                  Price not detected or still invalid. Enter a positive price before approval.
                </div>
              ) : null}

              <div className="space-y-3">
                <label htmlFor="review-generated-caption" className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">
                  Final Caption
                </label>
                <textarea
                  id="review-generated-caption"
                  value={draft.generated_caption}
                  onChange={(event) => setDraft((current) => ({ ...current, generated_caption: event.target.value }))}
                  rows={12}
                  className="w-full rounded-2xl border border-border-soft bg-panel px-4 py-3 text-sm leading-7 text-text-strong outline-none transition-colors focus:border-accent-primary"
                />
                <p className="text-xs text-text-muted">{draft.generated_caption.trim().length} characters</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
                <div className="space-y-3">
                  <label htmlFor="review-price" className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">
                    Final Price
                  </label>
                  <input
                    id="review-price"
                    type="text"
                    inputMode="decimal"
                    value={draft.my_price}
                    onChange={(event) => setDraft((current) => ({ ...current, my_price: event.target.value }))}
                    className="w-full rounded-2xl border border-border-soft bg-panel px-4 py-3 text-sm font-semibold text-text-strong outline-none transition-colors focus:border-accent-primary"
                  />
                </div>
                <div className="space-y-3">
                  <label htmlFor="decline-reason" className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">
                    Decline Reason
                  </label>
                  <input
                    id="decline-reason"
                    type="text"
                    value={declineReason}
                    onChange={(event) => setDeclineReason(event.target.value)}
                    placeholder="Optional note"
                    className="w-full rounded-2xl border border-border-soft bg-panel px-4 py-3 text-sm text-text-strong outline-none transition-colors focus:border-accent-primary"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-border-soft pt-4">
                <button
                  type="button"
                  onClick={handleDecline}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-full border border-accent-danger/20 bg-accent-danger/10 px-4 py-2 text-sm font-semibold text-accent-danger disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isDeclining ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                  Decline
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isBusy || !hasChanges}
                  className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-muted px-4 py-2 text-sm font-semibold text-text-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={Boolean(approveBlockedReason) || isBusy}
                  className="inline-flex items-center gap-2 rounded-full border border-accent-success/20 bg-accent-success/10 px-4 py-2 text-sm font-semibold text-accent-success disabled:cursor-not-allowed disabled:opacity-60"
                  title={approveBlockedReason ?? undefined}
                >
                  {isPublishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Approve & publish
                </button>
                {approveBlockedReason ? <p className="text-xs text-text-muted">{approveBlockedReason}</p> : null}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border-soft pt-4 text-sm text-text-muted">
                <button
                  type="button"
                  disabled={queue.selectedIndex <= 0}
                  onClick={() => {
                    const previous = queue.items[queue.selectedIndex - 1];
                    if (previous) {
                      router.replace(`/review?postId=${previous._id}`, { scroll: false });
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-border-soft px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={queue.selectedIndex >= queue.items.length - 1}
                  onClick={() => {
                    const next = queue.items[queue.selectedIndex + 1];
                    if (next) {
                      router.replace(`/review?postId=${next._id}`, { scroll: false });
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-border-soft px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default function ReviewDashboard({ requestedPostId }) {
  const { hasConvex, hasPublishWebhook } = useDashboardConfig();

  if (!hasConvex) {
    return <ReviewConfigurationState hasPublishWebhook={hasPublishWebhook} />;
  }

  return <ReviewDataView requestedPostId={requestedPostId} />;
}
