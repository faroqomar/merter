#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import sys

from _shared.structured_logging import emit_json, emit_log


PHASE = "phase_0_scaffold"
COMPONENT = "python.telegram_post"


def parse_photo_paths(raw_photos: str) -> list[str]:
    loaded = json.loads(raw_photos)
    if not isinstance(loaded, list) or not all(isinstance(item, str) for item in loaded):
        raise ValueError("--photos must be a JSON array of strings.")
    return loaded


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Phase 0 placeholder for Telegram posting.")
    parser.add_argument("--channel", required=True, help="Telegram target channel username or ID.")
    parser.add_argument("--caption", required=True, help="Final approved caption text.")
    parser.add_argument("--photos", required=True, help="JSON array of local photo paths.")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        photo_paths = parse_photo_paths(args.photos)
    except ValueError as exc:
        emit_log(COMPONENT, "python.telegram_post.invalid_input", level="ERROR", reason=str(exc))
        emit_json(
            {
                "success": False,
                "error": "invalid_input",
                "phase": PHASE,
                "reason": str(exc),
            }
        )
        return 2

    emit_log(COMPONENT, "python.telegram_post.start", channel=args.channel, photo_count=len(photo_paths))
    emit_log(
        COMPONENT,
        "python.telegram_post.not_implemented",
        level="ERROR",
        channel=args.channel,
        photo_count=len(photo_paths),
        phase=PHASE,
    )
    emit_json(
        {
            "success": False,
            "error": "not_implemented",
            "phase": PHASE,
            "channel": args.channel,
            "photo_count": len(photo_paths),
        }
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
