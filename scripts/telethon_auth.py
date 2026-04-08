#!/usr/bin/env python3
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from _shared.paths import resolve_session_stem
from _shared.structured_logging import emit_json, emit_log


PHASE = "phase_0_scaffold"
COMPONENT = "python.telethon_auth"


def build_parser() -> argparse.ArgumentParser:
    return argparse.ArgumentParser(description="Phase 0 placeholder for Telethon authentication.")


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[1]
    session_name = os.getenv("TELEGRAM_SESSION_NAME", "wholesale_session")
    session_stem = resolve_session_stem(session_name, repo_root)

    emit_log(COMPONENT, "python.telethon_auth.start", session_stem=str(session_stem))
    emit_log(
        COMPONENT,
        "python.telethon_auth.not_implemented",
        level="ERROR",
        session_stem=str(session_stem),
        phase=PHASE,
    )
    emit_json(
        {
            "success": False,
            "error": "not_implemented",
            "phase": PHASE,
            "session_stem": str(session_stem),
        }
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
