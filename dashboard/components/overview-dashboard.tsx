"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { useQuery } from "convex/react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Clock3, DatabaseZap, Radio } from "lucide-react";

import { useDashboardConfig } from "@/app/providers";
import Panel from "@/components/panel";
import StatusPill from "@/components/status-pill";
import { api } from "@/convex/_generated/api";
import { logDashboardEvent } from "@/lib/dashboard-logging";

type SystemStatusPayload = {
  status: "loading" | "running" | "protected" | "unreachable" | "misconfigured";
  httpStatus?: number;
  reason?: string;
};

const chartColors = {
  primary: "#0f766e",
  pending: "#c58b11",
  success: "#2f855a",
  danger: "#b5475b",
  info: "#2563eb",
  muted: "#d8cfbe",
};

function toneForSystemStatus(status: SystemStatusPayload["status"]) {
  switch (status) {
    case "running":
      return "success";
    case "unreachable":
      return "danger";
    case "protected":
      return "info";
    case "misconfigured":
      return "pending";
    default:
      return "neutral";
  }
}

function useSystemStatus() {
  const [status, setStatus] = useState<SystemStatusPayload>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch("/api/system-status", { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`system-status ${response.status} ${response.statusText}`.trim());
        }

        const payload = (await response.json()) as SystemStatusPayload;

        if (!cancelled) {
          setStatus(payload);
        }
      } catch (error) {
        if (!cancelled) {
          setStatus({
            status: "unreachable",
            reason: error instanceof Error ? error.message : "unknown_error",
          });
        }
      }
    }

    loadStatus();
    const intervalId = window.setInterval(loadStatus, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return status;
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center rounded-2xl border border-dashed border-border-soft bg-muted/60">
      <p className="max-w-xs text-center text-sm leading-6 text-text-muted">{message}</p>
    </div>
  );
}

function ActivityThumbnail({
  thumbnailPath,
  sourceLabel,
}: {
  thumbnailPath: string | null;
  sourceLabel: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (!thumbnailPath || hasError) {
    return <span>No image</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/media?path=${encodeURIComponent(thumbnailPath)}`}
      alt={sourceLabel}
      className="h-full w-full object-cover"
      onError={() => setHasError(true)}
    />
  );
}

function ConfigurationState() {
  return (
    <Panel className="p-6 sm:p-8">
      <div className="max-w-3xl space-y-4">
        <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Configuration Required</p>
        <h1 className="text-3xl font-semibold text-text-strong">Set a public-safe Convex URL before the dashboard can subscribe to live data.</h1>
        <p className="text-sm leading-7 text-text-muted">
          Phase 4 keeps the shell available even when the dashboard is not fully configured. Add `NEXT_PUBLIC_CONVEX_URL` or let Next expose
          `CONVEX_URL` through the dashboard runtime config, then restart the dev server.
        </p>
      </div>
    </Panel>
  );
}

function StatCard({
  label,
  value,
  context,
  tone = "neutral",
}: {
  label: string;
  value: string;
  context: string;
  tone?: "neutral" | "pending" | "success" | "info";
}) {
  const toneClass = {
    neutral: "text-text-strong",
    pending: "text-accent-pending",
    success: "text-accent-success",
    info: "text-accent-info",
  }[tone];

  return (
    <Panel className="p-5">
      <div className="space-y-3">
        <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">{label}</p>
        <p className={`tabular-nums text-3xl font-semibold ${toneClass}`}>{value}</p>
        <p className="text-sm leading-6 text-text-muted">{context}</p>
      </div>
    </Panel>
  );
}

function LoadingState() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Panel key={index} className="h-36 animate-pulse bg-muted/70" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="h-[430px] animate-pulse bg-muted/70" />
        <Panel className="h-[430px] animate-pulse bg-muted/70" />
      </div>
      <Panel className="h-44 animate-pulse bg-muted/70" />
    </div>
  );
}

function OverviewDataView() {
  const timezoneOffsetMinutes = new Date().getTimezoneOffset();
  const stats = useQuery(api.posts.getStats, { timezoneOffsetMinutes });
  const series = useQuery(api.posts.getOverviewSeries, { timezoneOffsetMinutes });
  const activity = useQuery(api.posts.listRecentActivity, { limit: 10 });
  const flowSummary = useQuery(api.flows.getActiveCount, {});
  const systemStatus = useSystemStatus();
  const isConvexLoading = stats === undefined || series === undefined || activity === undefined || flowSummary === undefined;
  const convexStatus = isConvexLoading
    ? { label: "connecting", tone: "neutral" as const }
    : { label: "live", tone: "success" as const };

  if (isConvexLoading) {
    return <LoadingState />;
  }

  const noRecentPosts = series.postsPerDay.every((entry) => entry.count === 0);
  const noReviewedPosts = series.approvalTrend.every((entry) => entry.approved === 0 && entry.declined === 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="font-dense text-sm uppercase tracking-[0.24em] text-text-muted">Overview</p>
          <h1 className="text-3xl font-semibold text-text-strong">System health, queue pressure, and the newest review intake.</h1>
        </div>
        <StatusPill
          label={stats.pendingReviewCount > 0 ? `${stats.pendingReviewCount} waiting for review` : "Queue under control"}
          tone={stats.pendingReviewCount > 0 ? "pending" : "success"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-4">
        <StatCard
          label="Posts Today"
          value={`${stats.postsTodayCount}`}
          context={stats.pendingReviewCount > 0 ? `${stats.pendingReviewCount} still pending review.` : "No review backlog right now."}
          tone={stats.pendingReviewCount > 0 ? "pending" : "neutral"}
        />
        <StatCard
          label="Last 7 Days"
          value={`${stats.postsLast7DaysCount}`}
          context="Total posts persisted through the current ingest pipeline."
          tone="info"
        />
        <StatCard
          label="Approval Rate"
          value={stats.approvalRateLast7Days === null ? "No data" : `${stats.approvalRateLast7Days}%`}
          context="Calculated from approved and declined posts only."
          tone={stats.approvalRateLast7Days === null ? "neutral" : "success"}
        />
        <StatCard
          label="Last Sync"
          value={stats.lastScrapeAt ? formatDistanceToNowStrict(stats.lastScrapeAt, { addSuffix: true }) : "No sync yet"}
          context="Based on the latest persisted scrape timestamp."
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Panel className="p-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Posts Per Day</p>
                  <h2 className="mt-1 text-xl font-semibold text-text-strong">Last 14 days of intake</h2>
                </div>
                <StatusPill label="Intake volume" tone="info" />
              </div>
              {noRecentPosts ? (
                <EmptyChartState message="No posts have been persisted in the last 14 days yet." />
              ) : (
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series.postsPerDay}>
                      <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} fill={chartColors.primary} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel className="p-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Posts By Category</p>
                    <h2 className="mt-1 text-xl font-semibold text-text-strong">Category balance</h2>
                  </div>
                  <StatusPill label="14-day mix" tone="primary" />
                </div>
                {noRecentPosts ? (
                  <EmptyChartState message="Category distribution appears after the first saved posts arrive." />
                ) : (
                  <div className="h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={series.postsByCategory}
                          dataKey="count"
                          nameKey="category"
                          innerRadius={54}
                          outerRadius={82}
                          paddingAngle={4}
                        >
                          {series.postsByCategory.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={
                                {
                                  casual: chartColors.primary,
                                  dress: chartColors.info,
                                  home: chartColors.success,
                                  other: chartColors.pending,
                                }[entry.category] ?? chartColors.muted
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </Panel>

            <Panel className="p-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Approval Trend</p>
                    <h2 className="mt-1 text-xl font-semibold text-text-strong">Last 7 days of review outcomes</h2>
                  </div>
                  <StatusPill label="Review outcomes" tone="success" />
                </div>
                {noReviewedPosts ? (
                  <EmptyChartState message="Approval and decline trend appears after review actions begin in Phase 5." />
                ) : (
                  <div className="h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={series.approvalTrend}>
                        <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={12} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="approved" stroke={chartColors.success} strokeWidth={2.5} dot={false} />
                        <Line type="monotone" dataKey="declined" stroke={chartColors.danger} strokeWidth={2.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </div>

        <Panel className="p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Recent Activity</p>
                <h2 className="mt-1 text-xl font-semibold text-text-strong">Newest items added to review</h2>
              </div>
              <StatusPill label={`${activity.length} items`} tone="pending" />
            </div>

            {activity.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-soft bg-muted/60 p-6">
                <p className="text-sm leading-6 text-text-muted">Newly saved review items will appear here as soon as the ingest path writes to Convex.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {activity.map((item) => (
                  <Link
                    key={item.postId}
                    href={`/review?postId=${item.postId}`}
                    onClick={() =>
                      logDashboardEvent("dashboard.overview", "dashboard.overview.activity.clicked", "INFO", {
                        post_id: item.postId,
                        target_label: item.targetLabel,
                        status: item.status,
                      })
                    }
                    className="flex gap-3 rounded-2xl border border-border-soft p-3 transition-colors hover:bg-muted/70"
                  >
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-xs font-semibold text-text-muted">
                      <ActivityThumbnail thumbnailPath={item.thumbnailPath} sourceLabel={item.sourceLabel} />
                      </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill label={item.category} tone="info" />
                        <StatusPill label={item.status.replace("_", " ")} tone={item.status === "pending_review" ? "pending" : "neutral"} />
                        {item.aiFailed ? <StatusPill label="AI fallback" tone="danger" /> : null}
                      </div>
                      <div>
                        <p className="truncate text-sm font-semibold text-text-strong">{item.sourceLabel}</p>
                        <p className="truncate text-xs leading-5 text-text-muted">{item.targetLabel}</p>
                      </div>
                      <p className="text-xs leading-5 text-text-muted">
                        Added {formatDistanceToNowStrict(item.createdAt, { addSuffix: true })}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="p-5">
        <div className="grid gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border-soft bg-muted/60 p-4">
            <div className="flex items-center gap-3">
              <Radio className="h-5 w-5 text-accent-primary" />
              <div className="space-y-1">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">N8N Status</p>
                <StatusPill
                  label={systemStatus.status === "protected" ? "running (auth required)" : systemStatus.status}
                  tone={toneForSystemStatus(systemStatus.status)}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border-soft bg-muted/60 p-4">
            <div className="flex items-center gap-3">
              <Activity className="h-5 w-5 text-accent-pending" />
              <div className="space-y-1">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Active Flows</p>
                <p className="tabular-nums text-lg font-semibold text-text-strong">{flowSummary.activeCount}</p>
                <p className="text-xs text-text-muted">{flowSummary.hasFlowRecords ? "From Convex flow records." : "No flow records saved yet."}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border-soft bg-muted/60 p-4">
            <div className="flex items-center gap-3">
              <DatabaseZap className="h-5 w-5 text-accent-success" />
              <div className="space-y-1">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Convex</p>
                <StatusPill label={convexStatus.label} tone={convexStatus.tone} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border-soft bg-muted/60 p-4">
            <div className="flex items-center gap-3">
              <Clock3 className="h-5 w-5 text-accent-info" />
              <div className="space-y-1">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Last Scrape</p>
                <p className="text-sm font-semibold text-text-strong">
                  {stats.lastScrapeAt ? formatDistanceToNowStrict(stats.lastScrapeAt, { addSuffix: true }) : "No scrape recorded"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}

export default function OverviewDashboard() {
  const { hasConvex } = useDashboardConfig();

  if (!hasConvex) {
    return <ConfigurationState />;
  }

  return <OverviewDataView />;
}
