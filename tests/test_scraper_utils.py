from __future__ import annotations

import sys
import unittest
from dataclasses import dataclass
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared.scraper_utils import canonical_source_channel, extract_price, first_non_empty_caption, group_messages, grouped_message_key, parse_since_window  # noqa: E402


@dataclass
class FakeMessage:
    id: int
    message: str = ""
    grouped_id: int | None = None


class ScraperUtilsTests(unittest.TestCase):
    def test_parse_since_window_accepts_minutes(self) -> None:
        self.assertEqual(int(parse_since_window("15m").total_seconds()), 15 * 60)

    def test_parse_since_window_accepts_hours(self) -> None:
        self.assertEqual(int(parse_since_window("2h").total_seconds()), 2 * 60 * 60)

    def test_parse_since_window_rejects_invalid_values(self) -> None:
        with self.assertRaises(ValueError):
            parse_since_window("soon")

    def test_canonical_source_channel_uses_stable_peer_id(self) -> None:
        self.assertEqual(canonical_source_channel(-1001234567890), "-1001234567890")

    def test_extract_price_detects_usd(self) -> None:
        match = extract_price("New set only $25 today")
        self.assertTrue(match.found)
        self.assertEqual(match.amount, 25.0)
        self.assertEqual(match.currency, "USD")

    def test_extract_price_detects_try(self) -> None:
        match = extract_price("Fiyat 850 TL")
        self.assertTrue(match.found)
        self.assertEqual(match.amount, 850.0)
        self.assertEqual(match.currency, "TRY")

    def test_extract_price_defaults_when_missing(self) -> None:
        match = extract_price("No price here")
        self.assertFalse(match.found)
        self.assertEqual(match.amount, 0.0)
        self.assertEqual(match.currency, "UNKNOWN")

    def test_first_non_empty_caption_uses_first_message_with_text(self) -> None:
        messages = [FakeMessage(id=1, message=""), FakeMessage(id=2, message="Caption"), FakeMessage(id=3, message="Later")]
        self.assertEqual(first_non_empty_caption(messages), "Caption")

    def test_group_messages_keeps_albums_together_and_orders_by_id(self) -> None:
        messages = [
            FakeMessage(id=4, grouped_id=100),
            FakeMessage(id=2),
            FakeMessage(id=3, grouped_id=100),
        ]
        grouped = group_messages(messages)
        self.assertEqual([[message.id for message in group] for group in grouped], [[2], [3, 4]])

    def test_grouped_message_key_raises_clear_error_when_id_is_missing(self) -> None:
        with self.assertRaisesRegex(ValueError, "missing both grouped_id and id"):
            grouped_message_key(type("MessageWithoutId", (), {"grouped_id": None})())

    def test_group_messages_surfaces_missing_id_as_clear_error(self) -> None:
        missing_id = type("MessageWithoutId", (), {"grouped_id": None, "message": ""})()
        with self.assertRaisesRegex(ValueError, "missing both grouped_id and id"):
            group_messages([FakeMessage(id=2), missing_id])


if __name__ == "__main__":
    unittest.main()
