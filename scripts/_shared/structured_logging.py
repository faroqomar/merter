from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from typing import Any, TextIO


def build_log_record(component: str, event: str, level: str = "INFO", **fields: Any) -> dict[str, Any]:
    record = {
        "component": component,
        "event": event,
        "level": level,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    record.update(fields)
    return record


def emit_log(
    component: str,
    event: str,
    level: str = "INFO",
    stream: TextIO | None = None,
    **fields: Any,
) -> dict[str, Any]:
    record = build_log_record(component=component, event=event, level=level, **fields)
    target = stream or sys.stderr
    target.write(json.dumps(record, ensure_ascii=False, sort_keys=True))
    target.write("\n")
    target.flush()
    return record


def emit_json(payload: Any, stream: TextIO | None = None, pretty: bool = False) -> None:
    target = stream or sys.stdout
    kwargs: dict[str, Any] = {"ensure_ascii": False, "sort_keys": True}
    if pretty:
        kwargs["indent"] = 2
    target.write(json.dumps(payload, **kwargs))
    target.write("\n")
    target.flush()
