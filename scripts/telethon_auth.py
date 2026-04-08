#!/usr/bin/env python3
from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

from _shared.env import ConfigError, load_root_env, require_env, require_int_env
from _shared.paths import resolve_session_stem
from _shared.structured_logging import emit_json, emit_log


COMPONENT = "python.telethon_auth"


def build_parser() -> argparse.ArgumentParser:
    return argparse.ArgumentParser(description="Authenticate the local Telegram session used by Telethon scripts.")


async def run_auth(repo_root: Path) -> dict[str, object]:
    load_root_env(repo_root)

    api_id = require_int_env("TELEGRAM_API_ID")
    api_hash = require_env("TELEGRAM_API_HASH")
    session_name = require_env("TELEGRAM_SESSION_NAME")
    session_stem = resolve_session_stem(session_name, repo_root)
    session_stem.parent.mkdir(parents=True, exist_ok=True)

    try:
        from telethon import TelegramClient
    except ImportError as exc:
        raise ConfigError("Telethon is not installed. Install requirements.txt before authenticating.") from exc

    emit_log(COMPONENT, "python.telethon_auth.start", session_stem=str(session_stem))

    async with TelegramClient(str(session_stem), api_id, api_hash) as client:
        await client.start()
        me = await client.get_me()
        user_id = int(getattr(me, "id", 0))
        username = getattr(me, "username", None)
        emit_log(
            COMPONENT,
            "python.telethon_auth.authenticated",
            session_stem=str(session_stem),
            user_id=user_id,
        )
        emit_log(COMPONENT, "python.telethon_auth.complete", session_stem=str(session_stem))
        return {
            "success": True,
            "session_stem": str(session_stem),
            "user_id": user_id,
            "username": username,
        }


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    parser.parse_args(argv)

    repo_root = Path(__file__).resolve().parents[1]
    try:
        payload = asyncio.run(run_auth(repo_root))
    except ConfigError as exc:
        emit_log(COMPONENT, "python.telethon_auth.config_error", level="ERROR", reason=str(exc))
        emit_json({"success": False, "error": "config_error", "reason": str(exc)})
        return 2
    except KeyboardInterrupt:
        reason = "Authentication cancelled."
        emit_log(COMPONENT, "python.telethon_auth.failed", level="ERROR", session_stem="unknown", reason=reason)
        emit_json({"success": False, "error": "cancelled", "reason": reason})
        return 1
    except Exception as exc:  # pragma: no cover - networked runtime path
        session_name = os.getenv("TELEGRAM_SESSION_NAME", "unknown")
        session_stem = resolve_session_stem(session_name, repo_root) if session_name != "unknown" else "unknown"
        emit_log(COMPONENT, "python.telethon_auth.failed", level="ERROR", session_stem=str(session_stem), reason=str(exc))
        emit_json({"success": False, "error": "runtime_error", "reason": str(exc), "session_stem": str(session_stem)})
        return 1

    emit_json(payload)
    return 0


if __name__ == "__main__":
    sys.exit(main())
