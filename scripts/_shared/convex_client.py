from __future__ import annotations

import json
from typing import Any
from urllib import error, request


class ConvexQueryError(RuntimeError):
    """Raised when a Convex HTTP query cannot be completed."""


def query_exists_by_source_msg_id(
    convex_url: str,
    convex_api_key: str,
    source_channel: str,
    source_message_id: int,
    timeout_seconds: int = 10,
) -> bool:
    payload = json.dumps(
        {
            "path": "posts:existsBySourceMsgId",
            "args": {
                "source_channel": source_channel,
                "source_message_id": source_message_id,
            },
        }
    ).encode("utf-8")

    req = request.Request(
        url=f"{convex_url.rstrip('/')}/api/query",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Convex {convex_api_key}",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=timeout_seconds) as response:
            raw_body = response.read().decode("utf-8")
    except error.HTTPError as exc:
        raw_body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed_error = json.loads(raw_body)
        except json.JSONDecodeError:
            raise ConvexQueryError(f"Convex query failed with HTTP {exc.code}: {raw_body or exc.reason}") from exc

        if isinstance(parsed_error, dict) and "code" in parsed_error and "message" in parsed_error:
            raise ConvexQueryError(
                f"Convex query failed with HTTP {exc.code}: {parsed_error['code']}: {parsed_error['message']}"
            ) from exc
        raise ConvexQueryError(f"Convex query failed with HTTP {exc.code}: {raw_body or exc.reason}") from exc
    except error.URLError as exc:
        raise ConvexQueryError(str(exc)) from exc

    try:
        parsed = json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise ConvexQueryError("Convex query returned invalid JSON.") from exc

    if isinstance(parsed, dict) and "code" in parsed and "message" in parsed:
        raise ConvexQueryError(f"{parsed['code']}: {parsed['message']}")
    if isinstance(parsed, dict) and "value" in parsed:
        return bool(parsed["value"])
    if isinstance(parsed, dict) and "result" in parsed:
        return bool(parsed["result"])
    raise ConvexQueryError("Convex query response did not contain a boolean result.")
