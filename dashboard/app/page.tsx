import type { Metadata } from "next";

import OverviewDashboard from "@/components/overview-dashboard";

export const metadata: Metadata = {
  title: "Overview",
  description: "Monitor queue pressure, ingest health, live Convex data, and recent review intake.",
};

export default function OverviewPage() {
  return <OverviewDashboard />;
}
