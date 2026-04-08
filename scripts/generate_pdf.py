#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path

from _shared.structured_logging import emit_json, emit_log


PHASE = "phase_0_scaffold"
COMPONENT = "python.generate_pdf"


def parse_posts(raw_posts: str) -> list[dict]:
    loaded = json.loads(raw_posts)
    if not isinstance(loaded, list):
        raise ValueError("--data must be a JSON array.")
    return loaded


def parse_catalog_date(raw_date: str) -> date:
    if raw_date == "today":
        return date.today()
    return date.fromisoformat(raw_date)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Phase 0 placeholder for daily catalog generation.")
    parser.add_argument("--date", required=True, help='Catalog date such as "today" or "2026-04-08".')
    parser.add_argument("--data", required=True, help="JSON array of post records.")
    parser.add_argument("--output", default="data/catalogs", help="Output directory for the generated PDF.")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        posts = parse_posts(args.data)
        catalog_date = parse_catalog_date(args.date)
    except (ValueError, json.JSONDecodeError) as exc:
        emit_log(COMPONENT, "python.generate_pdf.invalid_input", level="ERROR", reason=str(exc))
        emit_json(
            {
                "success": False,
                "error": "invalid_input",
                "phase": PHASE,
                "reason": str(exc),
            }
        )
        return 2
    output_dir = Path(args.output)
    output_path = output_dir / f"catalog_{catalog_date.isoformat()}.pdf"

    emit_log(
        COMPONENT,
        "python.generate_pdf.start",
        catalog_date=catalog_date.isoformat(),
        output_dir=str(output_dir),
        item_count=len(posts),
    )
    emit_log(
        COMPONENT,
        "python.generate_pdf.not_implemented",
        level="ERROR",
        catalog_date=catalog_date.isoformat(),
        output_dir=str(output_dir),
        phase=PHASE,
    )
    emit_json(
        {
            "success": False,
            "error": "not_implemented",
            "phase": PHASE,
            "catalog_date": catalog_date.isoformat(),
            "output_path": str(output_path),
            "item_count": len(posts),
        }
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
