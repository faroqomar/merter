import { readFile } from "node:fs/promises";

import { logDashboardEvent } from "@/lib/dashboard-logging";
import { detectContentType, resolveLocalMediaPath } from "@/lib/local-media";

export const dynamic = "force-dynamic";

function getSafeMediaFailure(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  const message = error instanceof Error ? error.message : "";

  if (code === "ENOENT" || /ENOENT/.test(message)) {
    return { status: 404, reason: "not_found" };
  }

  if (message === "path query param is required." || message === "path must stay within data/media.") {
    return { status: 400, reason: "invalid_path" };
  }

  return { status: 500, reason: "internal_error" };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filePath = searchParams.get("path");

  logDashboardEvent("dashboard.media", "dashboard.media.requested", "DEBUG", {
    requested_path: filePath ?? null,
  });

  try {
    const resolvedPath = resolveLocalMediaPath(filePath ?? "");
    const body = await readFile(resolvedPath);

    logDashboardEvent("dashboard.media", "dashboard.media.succeeded", "INFO", {
      resolved_path: resolvedPath,
    });

    return new Response(body, {
      headers: {
        "Content-Type": detectContentType(resolvedPath),
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (error) {
    const failure = getSafeMediaFailure(error);

    logDashboardEvent("dashboard.media", "dashboard.media.failed", "ERROR", {
      requested_path: filePath ?? null,
      reason: failure.reason,
    });

    return Response.json({ success: false, reason: failure.reason }, { status: failure.status });
  }
}
