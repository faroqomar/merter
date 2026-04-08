from __future__ import annotations

from datetime import date
from pathlib import Path
import re


def sanitize_channel(channel: str) -> str:
    cleaned = channel.strip().lstrip("@")
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", cleaned)
    cleaned = cleaned.strip("._-")
    return cleaned or "channel"


def resolve_session_stem(session_name: str, repo_root: Path) -> Path:
    stem = Path(session_name.strip() or "wholesale_session").name
    if stem.endswith(".session"):
        stem = stem[: -len(".session")]
    return repo_root / ".local" / "telegram" / stem


def media_message_dir(data_path: Path, channel: str, message_id: int) -> Path:
    return data_path / "media" / sanitize_channel(channel) / str(message_id)


def catalog_output_path(data_path: Path, catalog_date: date) -> Path:
    return data_path / "catalogs" / f"catalog_{catalog_date.isoformat()}.pdf"
