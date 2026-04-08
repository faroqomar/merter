from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import timedelta
from typing import Iterable, Sequence


_SINCE_PATTERN = re.compile(r"^(?P<value>\d+)(?P<unit>[mh])$")


@dataclass(frozen=True)
class PriceMatch:
    amount: float
    found: bool
    currency: str


def parse_since_window(raw_value: str) -> timedelta:
    candidate = raw_value.strip().lower()
    match = _SINCE_PATTERN.fullmatch(candidate)
    if not match:
        raise ValueError('--since must use the format "<number>m" or "<number>h".')

    value = int(match.group("value"))
    unit = match.group("unit")
    if value <= 0:
        raise ValueError("--since must be greater than zero.")

    if unit == "m":
        return timedelta(minutes=value)
    return timedelta(hours=value)


def canonical_source_channel(peer_id: int) -> str:
    return str(peer_id)


def extract_price(text: str) -> PriceMatch:
    source = (text or "").strip()
    if not source:
        return PriceMatch(amount=0.0, found=False, currency="UNKNOWN")

    patterns: Sequence[tuple[str, str | None]] = (
        (r"\$\s*(\d+(?:\.\d{1,2})?)", "USD"),
        (r"(\d+(?:\.\d{1,2})?)\s*\$", "USD"),
        (r"(\d+(?:\.\d{1,2})?)\s*usd\b", "USD"),
        (r"(\d+(?:\.\d{1,2})?)\s*دولار", "USD"),
        (r"price[:\s]+(\d+(?:\.\d{1,2})?)", None),
        (r"سعر[:\s]+(\d+(?:\.\d{1,2})?)", None),
        (r"(\d+(?:\.\d{1,2})?)\s*₺", "TRY"),
        (r"(\d+(?:\.\d{1,2})?)\s*tl\b", "TRY"),
    )

    lowered = source.lower()
    for pattern, currency in patterns:
        match = re.search(pattern, lowered)
        if not match:
            continue
        return PriceMatch(
            amount=float(match.group(1)),
            found=True,
            currency=currency or "UNKNOWN",
        )

    return PriceMatch(amount=0.0, found=False, currency="UNKNOWN")


def first_non_empty_caption(messages: Iterable[object]) -> str:
    for message in messages:
        caption = getattr(message, "message", "") or ""
        if caption.strip():
            return caption
    return ""


def grouped_message_key(message: object) -> tuple[int, int]:
    grouped_id = getattr(message, "grouped_id", None)
    if grouped_id is not None:
        return (0, int(grouped_id))
    message_id = getattr(message, "id", None)
    if message_id is None:
        raise ValueError("Message is missing both grouped_id and id.")
    return (1, int(message_id))


def group_messages(messages: Sequence[object]) -> list[list[object]]:
    ordered = sorted(messages, key=lambda message: int(getattr(message, "id", 10**18)))
    groups: dict[tuple[int, int], list[object]] = {}
    for message in ordered:
        groups.setdefault(grouped_message_key(message), []).append(message)
    return list(groups.values())
