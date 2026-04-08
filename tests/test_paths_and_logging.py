from __future__ import annotations

import io
import json
import sys
import unittest
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared.paths import catalog_output_path, media_message_dir, resolve_session_stem, sanitize_channel  # noqa: E402
from _shared.structured_logging import build_log_record, emit_json, emit_log  # noqa: E402


class PathAndLoggingTests(unittest.TestCase):
    def test_sanitize_channel_keeps_machine_safe_slug(self) -> None:
        self.assertEqual(sanitize_channel("@turkey.wholesale"), "turkey.wholesale")
        self.assertEqual(sanitize_channel("-100 123/456"), "100_123_456")

    def test_resolve_session_stem_uses_local_telegram_dir(self) -> None:
        session_path = resolve_session_stem("wholesale_session", ROOT)
        self.assertEqual(session_path, ROOT / ".local" / "telegram" / "wholesale_session")

    def test_media_message_dir_matches_contract(self) -> None:
        path = media_message_dir(ROOT / "data", "@my-channel", 12345)
        self.assertEqual(path, ROOT / "data" / "media" / "my-channel" / "12345")

    def test_catalog_output_path_matches_contract(self) -> None:
        path = catalog_output_path(ROOT / "data", date(2026, 4, 8))
        self.assertEqual(path, ROOT / "data" / "catalogs" / "catalog_2026-04-08.pdf")

    def test_build_log_record_is_structured(self) -> None:
        record = build_log_record("python.telethon_scraper", "python.telethon_scraper.start", channel="@source")
        self.assertEqual(record["component"], "python.telethon_scraper")
        self.assertEqual(record["event"], "python.telethon_scraper.start")
        self.assertEqual(record["channel"], "@source")
        self.assertIn("timestamp", record)

    def test_emit_log_writes_json_line(self) -> None:
        stream = io.StringIO()
        emit_log("python.telethon_scraper", "python.telethon_scraper.start", stream=stream, channel="@source")
        payload = json.loads(stream.getvalue())
        self.assertEqual(payload["event"], "python.telethon_scraper.start")
        self.assertEqual(payload["channel"], "@source")

    def test_emit_json_writes_machine_readable_output(self) -> None:
        stream = io.StringIO()
        emit_json({"success": False, "phase": "phase_0_scaffold"}, stream=stream)
        self.assertEqual(json.loads(stream.getvalue()), {"phase": "phase_0_scaffold", "success": False})


if __name__ == "__main__":
    unittest.main()
