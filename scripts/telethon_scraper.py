#!/usr/bin/env python3
from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timezone
from pathlib import Path
import os
import sys

from _shared.convex_client import ConvexQueryError, query_exists_by_source_msg_id
from _shared.env import ConfigError, load_root_env, require_absolute_dir_env, require_env, require_int_env
from _shared.paths import media_message_dir, resolve_session_stem
from _shared.scraper_utils import canonical_source_channel, extract_price, first_non_empty_caption, group_messages, parse_since_window
from _shared.structured_logging import emit_json, emit_log


COMPONENT = "python.telethon_scraper"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Scrape recent photo posts from a source Telegram channel.")
    parser.add_argument("--channel", required=True, help="Telegram source channel username or ID.")
    parser.add_argument("--since", default="15m", help="Relative time window such as 15m or 1h.")
    parser.add_argument("--output", choices=("json", "pretty"), default="json", help="Machine output mode.")
    return parser


def should_skip_existing_post(channel: str, source_message_id: int) -> bool:
    convex_url = os.getenv("CONVEX_URL", "").strip()
    convex_api_key = os.getenv("CONVEX_API_KEY", "").strip()
    if not convex_url or not convex_api_key:
        return False

    try:
        exists = query_exists_by_source_msg_id(
            convex_url=convex_url,
            convex_api_key=convex_api_key,
            source_channel=channel,
            source_message_id=source_message_id,
        )
    except ConvexQueryError as exc:
        emit_log(
            COMPONENT,
            "python.telethon_scraper.dedupe_check_failed",
            level="WARN",
            channel=channel,
            source_message_id=source_message_id,
            reason=str(exc),
        )
        return False

    if exists:
        emit_log(
            COMPONENT,
            "python.telethon_scraper.dedupe_hit",
            channel=channel,
            source_message_id=source_message_id,
        )
    return exists


async def scrape_channel(channel: str, since: str, repo_root: Path) -> list[dict[str, object]]:
    load_root_env(repo_root)
    cutoff = datetime.now(timezone.utc) - parse_since_window(since)

    api_id = require_int_env("TELEGRAM_API_ID")
    api_hash = require_env("TELEGRAM_API_HASH")
    session_name = require_env("TELEGRAM_SESSION_NAME")
    data_path = require_absolute_dir_env("DATA_PATH")
    session_stem = resolve_session_stem(session_name, repo_root)

    try:
        from telethon import TelegramClient
        from telethon.utils import get_peer_id
    except ImportError as exc:
        raise ConfigError("Telethon is not installed. Install requirements.txt before scraping.") from exc

    async with TelegramClient(str(session_stem), api_id, api_hash) as client:
        if not await client.is_user_authorized():
            raise ConfigError("Telethon session is missing or unauthorized. Run scripts/telethon_auth.py first.")

        entity = await client.get_entity(channel)
        source_channel = canonical_source_channel(get_peer_id(entity))
        messages = await client.get_messages(entity, limit=100)

        results: list[dict[str, object]] = []
        for group in group_messages(messages):
            if not group:
                continue

            newest_message = max(group, key=lambda message: int(getattr(message, "id")))
            message_date = getattr(newest_message, "date", None)
            if message_date is None or message_date < cutoff:
                continue

            photo_messages = [message for message in group if getattr(message, "photo", None) is not None]
            if not photo_messages:
                emit_log(
                    COMPONENT,
                    "python.telethon_scraper.skip_message",
                    channel=source_channel,
                    source_message_id=int(getattr(group[0], "id")),
                    reason="no_photo_media",
                )
                continue

            source_message_id = int(min(int(getattr(message, "id")) for message in group))
            if should_skip_existing_post(source_channel, source_message_id):
                continue

            caption = first_non_empty_caption(group)
            media_dir = media_message_dir(data_path, source_channel, source_message_id)
            media_dir.mkdir(parents=True, exist_ok=True)

            photo_paths: list[str] = []
            for index, message in enumerate(sorted(photo_messages, key=lambda item: int(getattr(item, "id"))), start=1):
                target_path = media_dir / f"photo_{index}.jpg"
                downloaded_path = await client.download_media(message, file=str(target_path))
                if downloaded_path:
                    photo_paths.append(str(Path(downloaded_path).resolve()))

            if not photo_paths:
                emit_log(
                    COMPONENT,
                    "python.telethon_scraper.skip_message",
                    channel=source_channel,
                    source_message_id=source_message_id,
                    reason="download_failed",
                )
                continue

            price = extract_price(caption)
            emit_log(
                COMPONENT,
                "python.telethon_scraper.downloaded_media",
                channel=source_channel,
                source_message_id=source_message_id,
                photo_count=len(photo_paths),
            )
            results.append(
                {
                    "source_message_id": source_message_id,
                    "source_channel": source_channel,
                    "original_caption": caption,
                    "photo_paths": photo_paths,
                    "photo_count": len(photo_paths),
                    "original_price": price.amount,
                    "price_found": price.found,
                    "original_currency": price.currency,
                    "scraped_at": int(message_date.timestamp() * 1000),
                }
            )

        return results


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    pretty = args.output == "pretty"
    emit_log(COMPONENT, "python.telethon_scraper.start", channel=args.channel, since=args.since, output=args.output)
    try:
        posts = asyncio.run(scrape_channel(args.channel, args.since, Path(__file__).resolve().parents[1]))
    except ValueError as exc:
        emit_log(COMPONENT, "python.telethon_scraper.invalid_input", level="ERROR", reason=str(exc))
        emit_json({"success": False, "error": "invalid_input", "reason": str(exc)})
        return 2
    except ConfigError as exc:
        emit_log(COMPONENT, "python.telethon_scraper.config_error", level="ERROR", reason=str(exc))
        emit_json({"success": False, "error": "config_error", "reason": str(exc)})
        return 2
    except Exception as exc:  # pragma: no cover - networked runtime path
        emit_log(COMPONENT, "python.telethon_scraper.failed", level="ERROR", channel=args.channel, reason=str(exc))
        emit_json({"success": False, "error": "runtime_error", "reason": str(exc), "channel": args.channel})
        return 1

    emit_log(COMPONENT, "python.telethon_scraper.complete", channel=args.channel, item_count=len(posts))
    emit_json(posts, pretty=pretty)
    return 0


if __name__ == "__main__":
    sys.exit(main())
