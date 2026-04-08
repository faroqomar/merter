#!/usr/bin/env python3
from __future__ import annotations

import argparse
import sys

from _shared.structured_logging import emit_json, emit_log


PHASE = "phase_0_scaffold"
COMPONENT = "python.telethon_scraper"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Phase 0 placeholder for Telegram scraping.")
    parser.add_argument("--channel", required=True, help="Telegram source channel username or ID.")
    parser.add_argument("--since", default="15m", help="Relative time window such as 15m or 1h.")
    parser.add_argument("--output", choices=("json", "pretty"), default="json", help="Machine output mode.")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    pretty = args.output == "pretty"

    emit_log(COMPONENT, "python.telethon_scraper.start", channel=args.channel, since=args.since, output=args.output)
    emit_log(
        COMPONENT,
        "python.telethon_scraper.not_implemented",
        level="ERROR",
        channel=args.channel,
        since=args.since,
        phase=PHASE,
    )
    emit_json([], pretty=pretty)
    return 2


if __name__ == "__main__":
    sys.exit(main())
