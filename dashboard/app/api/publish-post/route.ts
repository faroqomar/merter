import { logDashboardEvent } from "@/lib/dashboard-logging";

export const dynamic = "force-dynamic";

const REQUEST_TIMEOUT_MS = 15_000;

function getPublishWebhookUrl() {
  return process.env.N8N_PUBLISH_WEBHOOK ?? process.env.NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK ?? "";
}

function getOrigin(request: Request) {
  return new URL(request.url).origin;
}

function isAllowedOrigin(request: Request) {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    return true;
  }
  return originHeader === getOrigin(request);
}

async function parseUpstreamJson(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    const snippet = (await response.text()).slice(0, 200);
    throw new Error(`non_json_upstream_response:${response.status}:${snippet}`);
  }

  return response.json();
}

export async function POST(request: Request) {
  const publishWebhookUrl = getPublishWebhookUrl();

  if (!isAllowedOrigin(request)) {
    logDashboardEvent("dashboard.publish", "dashboard.publish.proxy_blocked", "WARN", {
      reason: "origin_mismatch",
    });
    return Response.json({ success: false, error: "forbidden", reason: "origin_mismatch" }, { status: 403 });
  }

  if (!publishWebhookUrl) {
    logDashboardEvent("dashboard.publish", "dashboard.publish.proxy_failed", "ERROR", {
      reason: "publish_webhook_missing",
    });
    return Response.json({ success: false, error: "config_error", reason: "publish_webhook_missing" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "invalid_request", reason: "invalid_json_body" }, { status: 400 });
  }

  logDashboardEvent("dashboard.publish", "dashboard.publish.proxy_requested", "INFO", {
    configured: true,
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstream = await fetch(publishWebhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const payload = await parseUpstreamJson(upstream);

    logDashboardEvent("dashboard.publish", "dashboard.publish.proxy_succeeded", upstream.ok ? "INFO" : "WARN", {
      upstream_status: upstream.status,
      success: payload?.success ?? null,
      error: payload?.error ?? null,
      reason: payload?.reason ?? null,
    });

    return Response.json(payload, { status: upstream.status });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";
    const failureReason = error instanceof Error && error.name === "AbortError" ? "publish_proxy_timeout" : reason;

    logDashboardEvent("dashboard.publish", "dashboard.publish.proxy_failed", "ERROR", {
      reason: failureReason,
    });

    return Response.json(
      { success: false, error: "publish_proxy_failed", reason: failureReason },
      { status: failureReason === "publish_proxy_timeout" ? 504 : 502 },
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
