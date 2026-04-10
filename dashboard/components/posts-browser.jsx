"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { useQuery } from "convex/react";
import { Search } from "lucide-react";

import { useDashboardConfig } from "@/app/providers";
import Panel from "@/components/panel";
import StatusPill from "@/components/status-pill";
import { api } from "@/convex/_generated/api";
import { logDashboardEvent } from "@/lib/dashboard-logging";
import { applyPageSearch, formatReviewStatusLabel } from "@/lib/posts-browser";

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

function toDateStart(dateValue) {
  if (!dateValue) {
    return undefined;
  }

  return new Date(`${dateValue}T00:00:00`).getTime();
}

function toDateEnd(dateValue) {
  if (!dateValue) {
    return undefined;
  }

  return new Date(`${dateValue}T23:59:59.999`).getTime();
}

function PostsConfigurationState() {
  return (
    <Panel className="p-6 sm:p-8">
      <div className="max-w-3xl space-y-4">
        <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Configuration Required</p>
        <h1 className="text-3xl font-semibold text-text-strong">Connect Convex before the posts browser can load history.</h1>
        <p className="text-sm leading-7 text-text-muted">
          The posts route subscribes to live Convex data. Set `NEXT_PUBLIC_CONVEX_URL` or expose `CONVEX_URL` through the dashboard runtime,
          then restart the app.
        </p>
      </div>
    </Panel>
  );
}

function PostsLoadingState() {
  return (
    <div className="space-y-4">
      <Panel className="h-28 animate-pulse bg-muted/70" />
      <Panel className="h-[520px] animate-pulse bg-muted/70" />
    </div>
  );
}

function formatCreatedAt(timestamp) {
  if (!Number.isFinite(timestamp)) {
    return "Unknown date";
  }

  const createdAt = new Date(timestamp);
  if (Number.isNaN(createdAt.getTime())) {
    return "Unknown date";
  }

  return formatDistanceToNowStrict(createdAt, { addSuffix: true });
}

function formatPriceLabel(price) {
  return price === null || price === undefined ? "Unset" : String(price);
}

export default function PostsBrowser() {
  const { hasConvex } = useDashboardConfig();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [targetChannel, setTargetChannel] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [selectedPostId, setSelectedPostId] = useState(null);

  const queryArgs = useMemo(
    () => {
      const nextArgs = {
        page,
        page_size: 20,
      };

      if (status !== "all") {
        nextArgs.status = status;
      }
      if (category !== "all") {
        nextArgs.category = category;
      }
      if (targetChannel !== "all") {
        nextArgs.target_channel = targetChannel;
      }

      const createdAtFrom = toDateStart(dateFrom);
      const createdAtTo = toDateEnd(dateTo);
      if (createdAtFrom !== undefined) {
        nextArgs.created_at_from = createdAtFrom;
      }
      if (createdAtTo !== undefined) {
        nextArgs.created_at_to = createdAtTo;
      }

      return nextArgs;
    },
    [category, dateFrom, dateTo, page, status, targetChannel],
  );

  const result = useQuery(api.posts.getAll, queryArgs);
  const visibleItems = useMemo(() => applyPageSearch(result?.items ?? [], search), [result?.items, search]);
  const selectedPost = useMemo(
    () => visibleItems.find((item) => item._id === selectedPostId) ?? visibleItems[0] ?? null,
    [selectedPostId, visibleItems],
  );

  if (!hasConvex) {
    return <PostsConfigurationState />;
  }

  if (result === undefined) {
    return <PostsLoadingState />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="space-y-2">
          <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Posts Database</p>
          <h1 className="text-3xl font-semibold text-text-strong">Search history, inspect outcomes, and jump pending items back into review.</h1>
        </div>
        <StatusPill label={`${result.totalCount} total posts`} tone="info" />
      </div>

      <Panel className="p-5">
        <div className="grid gap-4 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,1.2fr)]">
          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">Status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(0);
              }}
              className="w-full rounded-2xl border border-border-soft bg-panel px-3 py-2 text-text-strong"
            >
              <option value="all">All</option>
              <option value="pending_review">Pending review</option>
              <option value="posted">Posted</option>
              <option value="declined">Declined</option>
              <option value="failed">Failed</option>
            </select>
          </label>

          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">Category</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(0);
              }}
              className="w-full rounded-2xl border border-border-soft bg-panel px-3 py-2 text-text-strong"
            >
              <option value="all">All</option>
              <option value="casual">Casual</option>
              <option value="dress">Dress</option>
              <option value="home">Home</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">Target</span>
            <select
              value={targetChannel}
              onChange={(event) => {
                setTargetChannel(event.target.value);
                setPage(0);
              }}
              className="w-full rounded-2xl border border-border-soft bg-panel px-3 py-2 text-text-strong"
            >
              <option value="all">All</option>
              {(result.targetChannels ?? []).map((channelValue) => (
                <option key={channelValue} value={channelValue}>
                  {channelValue}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(0);
              }}
              className="w-full rounded-2xl border border-border-soft bg-panel px-3 py-2 text-text-strong"
            />
          </label>

          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(0);
              }}
              className="w-full rounded-2xl border border-border-soft bg-panel px-3 py-2 text-text-strong"
            />
          </label>

          <label className="space-y-2 text-sm text-text-muted">
            <span className="font-dense text-xs uppercase tracking-[0.24em]">Search This Page</span>
            <div className="flex items-center gap-2 rounded-2xl border border-border-soft bg-panel px-3 py-2">
              <Search className="h-4 w-4 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Caption, channel, status"
                className="w-full bg-transparent text-sm text-text-strong outline-none"
              />
            </div>
          </label>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel className="overflow-hidden">
          <div className="border-b border-border-soft px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">History</p>
                <h2 className="mt-1 text-xl font-semibold text-text-strong">Latest posts</h2>
              </div>
              <p className="text-sm text-text-muted">
                Page {result.page + 1} of {result.totalPages}
              </p>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="p-8 text-sm text-text-muted">No posts matched the current filters on this page.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-soft text-sm">
                <thead className="bg-muted/70 text-left text-text-muted">
                  <tr>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Status</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Category</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Source</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Target</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Price</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Created</th>
                    <th className="px-4 py-3 font-dense text-xs uppercase tracking-[0.24em]">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {visibleItems.map((item) => (
                    <tr
                      key={item._id}
                      className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                        selectedPost?._id === item._id ? "bg-accent-primary/5" : ""
                      }`}
                      onClick={() => setSelectedPostId(item._id)}
                    >
                      <td className="px-4 py-3">
                        <StatusPill label={formatReviewStatusLabel(item.status)} tone={toneForStatus(item.status)} />
                      </td>
                      <td className="px-4 py-3 text-text-strong">{item.category}</td>
                      <td className="px-4 py-3 text-text-strong">{item.sourceLabel}</td>
                      <td className="px-4 py-3 text-text-strong">{item.targetLabel}</td>
                      <td className="px-4 py-3 text-text-strong">{formatPriceLabel(item.my_price)}</td>
                      <td className="px-4 py-3 text-text-muted">{formatCreatedAt(item.created_at)}</td>
                      <td className="px-4 py-3">
                        {item.status === "pending_review" ? (
                          <Link
                            href={`/review?postId=${item._id}`}
                            onClick={() =>
                              logDashboardEvent("dashboard.posts", "dashboard.posts.open_review.clicked", "INFO", {
                                post_id: item._id,
                              })
                            }
                            className="inline-flex rounded-full border border-border-soft px-3 py-1.5 text-xs font-semibold text-text-strong"
                          >
                            Open review
                          </Link>
                        ) : (
                          <span className="text-xs text-text-muted">History only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border-soft px-5 py-4">
            <button
              type="button"
              disabled={!result.hasPreviousPage}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="rounded-full border border-border-soft px-4 py-2 text-sm font-semibold text-text-strong disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!result.hasNextPage}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm font-semibold text-text-strong disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="space-y-4">
            <div>
              <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Detail</p>
              <h2 className="mt-1 text-xl font-semibold text-text-strong">{selectedPost ? selectedPost.sourceLabel : "Select a post"}</h2>
            </div>

            {!selectedPost ? (
              <p className="text-sm leading-7 text-text-muted">Pick a row to inspect the source content, generated caption, and publish metadata.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill label={formatReviewStatusLabel(selectedPost.status)} tone={toneForStatus(selectedPost.status)} />
                  {selectedPost.ai_failed ? <StatusPill label="AI fallback" tone="pending" /> : null}
                  {selectedPost.caption_edited ? <StatusPill label="Caption edited" tone="info" /> : null}
                  {selectedPost.price_edited ? <StatusPill label="Price edited" tone="info" /> : null}
                </div>

                <div className="space-y-3 text-sm text-text-muted">
                  <div>
                    <p className="font-dense text-xs uppercase tracking-[0.24em]">Source Caption</p>
                    <p className="mt-1 whitespace-pre-wrap text-text-strong">{selectedPost.original_caption || "No source caption"}</p>
                  </div>
                  <div>
                    <p className="font-dense text-xs uppercase tracking-[0.24em]">Generated Caption</p>
                    <p className="mt-1 whitespace-pre-wrap text-text-strong">{selectedPost.generated_caption || "No generated caption"}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="font-dense text-xs uppercase tracking-[0.24em]">Original Price</p>
                      <p className="mt-1 text-text-strong">
                        {selectedPost.price_found ? `${selectedPost.original_currency} ${selectedPost.original_price}` : "Not detected"}
                      </p>
                    </div>
                    <div>
                      <p className="font-dense text-xs uppercase tracking-[0.24em]">My Price</p>
                      <p className="mt-1 text-text-strong">{formatPriceLabel(selectedPost.my_price)}</p>
                    </div>
                    <div>
                      <p className="font-dense text-xs uppercase tracking-[0.24em]">Telegram Message</p>
                      <p className="mt-1 text-text-strong">{selectedPost.telegram_message_id ?? "Not posted yet"}</p>
                    </div>
                    <div>
                      <p className="font-dense text-xs uppercase tracking-[0.24em]">Reviewed</p>
                      <p className="mt-1 text-text-strong">
                        {selectedPost.reviewed_at ? formatCreatedAt(selectedPost.reviewed_at) : "Pending"}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
