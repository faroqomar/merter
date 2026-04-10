"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";

type DashboardConfigValue = {
  convexUrl: string;
  hasConvex: boolean;
  n8nUrl: string;
  hasPublishWebhook: boolean;
};

const DashboardConfigContext = createContext<DashboardConfigValue>({
  convexUrl: "",
  hasConvex: false,
  n8nUrl: "",
  hasPublishWebhook: false,
});

export function useDashboardConfig() {
  return useContext(DashboardConfigContext);
}

export default function Providers({ children }: { children: ReactNode }) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  const n8nUrl = process.env.NEXT_PUBLIC_N8N_URL ?? "";
  const hasPublishWebhook = process.env.NEXT_PUBLIC_HAS_N8N_PUBLISH_WEBHOOK === "true";
  const [client] = useState(() => (convexUrl ? new ConvexReactClient(convexUrl) : null));

  const config = useMemo(
    () => ({
      convexUrl,
      hasConvex: Boolean(convexUrl),
      n8nUrl,
      hasPublishWebhook,
    }),
    [convexUrl, hasPublishWebhook, n8nUrl],
  );

  if (!client) {
    return <DashboardConfigContext.Provider value={config}>{children}</DashboardConfigContext.Provider>;
  }

  return (
    <DashboardConfigContext.Provider value={config}>
      <ConvexProvider client={client}>{children}</ConvexProvider>
    </DashboardConfigContext.Provider>
  );
}
