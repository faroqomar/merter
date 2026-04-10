"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { useQuery } from "convex/react";
import {
  BookImage,
  GitBranch,
  LayoutDashboard,
  PanelLeftClose,
  Rows3,
  SlidersHorizontal,
} from "lucide-react";

import { useDashboardConfig } from "@/app/providers";
import Panel from "@/components/panel";
import StatusPill from "@/components/status-pill";
import { api } from "@/convex/_generated/api";
import { logDashboardEvent } from "@/lib/dashboard-logging";
import { navigationItems } from "@/lib/navigation";

const iconMap = {
  "layout-dashboard": LayoutDashboard,
  "panel-left-close": PanelLeftClose,
  "rows-3": Rows3,
  "git-branch": GitBranch,
  "book-image": BookImage,
  "sliders-horizontal": SlidersHorizontal,
};

const DefaultIcon = LayoutDashboard;

function QueueSnapshot() {
  const { hasConvex } = useDashboardConfig();

  if (!hasConvex) {
    return <StatusPill label="Convex URL missing" tone="danger" />;
  }

  return <QueueSnapshotData />;
}

function QueueSnapshotData() {
  const stats = useQuery(api.posts.getStats, {
    timezoneOffsetMinutes: new Date().getTimezoneOffset(),
  });

  if (stats === undefined) {
    return <StatusPill label="Loading queue" tone="neutral" />;
  }

  const lastScrapeLabel = stats.lastScrapeAt
    ? formatDistanceToNowStrict(stats.lastScrapeAt, { addSuffix: true })
    : "No scrape yet";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill label={`${stats.pendingReviewCount} pending review`} tone={stats.pendingReviewCount > 0 ? "pending" : "success"} />
      <StatusPill label={`Last scrape ${lastScrapeLabel}`} tone="neutral" />
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeItem = navigationItems.find((item) => item.href === pathname) ?? null;
  const activeLabel = activeItem?.label ?? "Dashboard";
  const activeDescription = activeItem?.description ?? "Navigate between the operator dashboard surfaces.";

  return (
    <div className="min-h-screen px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1600px] gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)]">
          <Panel className="flex h-full flex-col justify-between p-5">
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="font-dense text-xs uppercase tracking-[0.28em] text-text-muted">Wholesale Catalog Automator</p>
                <h1 className="text-2xl font-semibold leading-tight text-text-strong">Operator Dashboard</h1>
                <p className="text-sm leading-6 text-text-muted">Built for one operator, one local workflow, and a manual-review-first publishing path.</p>
              </div>

              <nav className="space-y-2" aria-label="Main navigation">
                {navigationItems.map((item) => {
                  const Icon = iconMap[item.icon] ?? DefaultIcon;
                  const isActive = pathname === item.href;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() =>
                        logDashboardEvent("dashboard.navigation", "dashboard.navigation.clicked", "INFO", {
                          route: item.href,
                          label: item.label,
                        })
                      }
                      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                        isActive
                          ? "border-accent-primary/20 bg-accent-primary/10 text-accent-primary"
                          : "border-transparent bg-transparent text-text-muted hover:border-border-soft hover:bg-muted"
                      }`}
                    >
                      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                      <span className="min-w-0 space-y-1">
                        <span className="block font-semibold">{item.label}</span>
                        <span className="block text-xs leading-5">{item.description}</span>
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-2xl border border-border-soft bg-muted p-4">
              <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Phase Boundary</p>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                Phase 5 now ships review, publish, and posts history. Catalogs, channels, and settings remain intentionally deferred.
              </p>
            </div>
          </Panel>
        </aside>

        <div className="min-w-0 space-y-4">
          <Panel className="p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="space-y-2">
                <p className="font-dense text-xs uppercase tracking-[0.24em] text-text-muted">Current Route</p>
                <div>
                  <h2 className="text-2xl font-semibold text-text-strong">{activeLabel}</h2>
                  <p className="text-sm leading-6 text-text-muted">{activeDescription}</p>
                </div>
              </div>
              <QueueSnapshot />
            </div>
          </Panel>

          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
