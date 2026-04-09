const REQUEST_TIMEOUT_MS = 3000;

export function classifySystemStatus({ baseUrl, ok }) {
  if (!baseUrl) {
    return "misconfigured";
  }

  if (ok === "protected") {
    return "protected";
  }

  return ok ? "running" : "unreachable";
}

export async function fetchSystemStatus(baseUrl, fetchImpl = fetch) {
  if (!baseUrl) {
    return { status: "misconfigured" };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchImpl(baseUrl, {
      method: "GET",
      headers: { Accept: "text/html,application/json" },
      signal: controller.signal,
    });

    const statusKind = response.ok ? true : response.status === 401 || response.status === 403 ? "protected" : false;

    return {
      status: classifySystemStatus({ baseUrl, ok: statusKind }),
      httpStatus: response.status,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";

    return {
      status: "unreachable",
      reason,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
