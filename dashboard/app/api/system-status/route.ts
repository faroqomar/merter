import { logDashboardEvent } from "@/lib/dashboard-logging";
import { fetchSystemStatus } from "@/lib/system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_N8N_URL ?? process.env.N8N_URL ?? "";

  logDashboardEvent("dashboard.system", "dashboard.system_status.requested", "DEBUG", {
    configured: Boolean(baseUrl),
  });

  try {
    const payload = await fetchSystemStatus(baseUrl);

    if (payload.status === "running") {
      logDashboardEvent("dashboard.system", "dashboard.system_status.succeeded", "INFO", {
        configured: Boolean(baseUrl),
        status: payload.status,
        http_status: payload.httpStatus ?? null,
        reason: payload.reason ?? null,
      });
    } else {
      logDashboardEvent("dashboard.system", "dashboard.system_status.degraded", "WARN", {
        configured: Boolean(baseUrl),
        status: payload.status,
        http_status: payload.httpStatus ?? null,
        reason: payload.reason ?? null,
      });
    }

    return Response.json(payload);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    logDashboardEvent("dashboard.system", "dashboard.system_status.failed", "ERROR", {
      configured: Boolean(baseUrl),
      error: reason,
    });

    return Response.json({ status: "unreachable", reason: "internal_error" }, { status: 500 });
  }
}
