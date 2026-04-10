#!/usr/bin/env python3
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from _shared.env import ConfigError, load_root_env, require_env, require_int_env
from _shared.paths import resolve_session_stem
from _shared.structured_logging import emit_json, emit_log


COMPONENT = "python.telegram_post"


def parse_photo_paths(raw_photos: str) -> list[str]:
    loaded = json.loads(raw_photos)
    if not isinstance(loaded, list) or not all(isinstance(item, str) for item in loaded):
        raise ValueError("--photos must be a JSON array of strings.")
    return loaded


def validate_photo_paths(photo_paths: list[str]) -> list[str]:
    if not photo_paths:
        raise ValueError("--photos must include at least one file path.")

    resolved_paths: list[str] = []

    for raw_path in photo_paths:
        candidate = Path(raw_path).expanduser()
        if not candidate.exists():
            raise ValueError(f"Photo path does not exist: {raw_path}")
        if not candidate.is_file():
            raise ValueError(f"Photo path must be a file: {raw_path}")
        resolved_paths.append(str(candidate.resolve()))

    return resolved_paths


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Publish an approved Telegram post using the local Telethon session.")
    parser.add_argument("--channel", required=True, help="Telegram target channel username or ID.")
    parser.add_argument("--caption", required=True, help="Final approved caption text.")
    parser.add_argument("--photos", required=True, help="JSON array of local photo paths.")
    return parser


async def publish_post(repo_root: Path, channel: str, caption: str, photo_paths: list[str]) -> dict[str, object]:
    load_root_env(repo_root)

    api_id = require_int_env("TELEGRAM_API_ID")
    api_hash = require_env("TELEGRAM_API_HASH")
    session_name = require_env("TELEGRAM_SESSION_NAME")
    session_stem = resolve_session_stem(session_name, repo_root)

    try:
        from telethon import TelegramClient
    except ImportError as exc:
        raise ConfigError("Telethon is not installed. Install requirements.txt before publishing.") from exc

    emit_log(COMPONENT, "python.telegram_post.start", channel=channel, photo_count=len(photo_paths))

    async with TelegramClient(str(session_stem), api_id, api_hash) as client:
        if not await client.is_user_authorized():
            raise ConfigError("Telethon session is missing or unauthorized. Run scripts/telethon_auth.py first.")

        entity = await client.get_entity(channel)
        sent = await client.send_file(entity, file=photo_paths, caption=caption, parse_mode=None)

    first_message = sent[0] if isinstance(sent, list) else sent
    telegram_message_id = int(first_message.id)
    payload = {
        "success": True,
        "channel": channel,
        "photo_count": len(photo_paths),
        "telegram_message_id": telegram_message_id,
    }

    emit_log(
        COMPONENT,
        "python.telegram_post.complete",
        channel=channel,
        photo_count=len(photo_paths),
        telegram_message_id=telegram_message_id,
    )
    return payload


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    try:
        photo_paths = validate_photo_paths(parse_photo_paths(args.photos))
    except ValueError as exc:
        emit_log(COMPONENT, "python.telegram_post.invalid_input", level="ERROR", reason=str(exc))
        emit_json(
            {
                "success": False,
                "error": "invalid_input",
                "reason": str(exc),
            }
        )
        return 2

    repo_root = Path(__file__).resolve().parents[1]

    try:
        payload = asyncio.run(publish_post(repo_root, args.channel, args.caption, photo_paths))
    except ConfigError as exc:
        emit_log(COMPONENT, "python.telegram_post.config_error", level="ERROR", reason=str(exc))
        emit_json({"success": False, "error": "config_error", "reason": str(exc)})
        return 2
    except Exception as exc:  # pragma: no cover - networked runtime path
        emit_log(COMPONENT, "python.telegram_post.failed", level="ERROR", channel=args.channel, reason=str(exc))
        emit_json({"success": False, "error": "runtime_error", "reason": str(exc), "channel": args.channel})
        return 1

    emit_json(payload)
    return 0


if __name__ == "__main__":
    sys.exit(main())
