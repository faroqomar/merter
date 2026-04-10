from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
import uuid
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import generate_pdf  # noqa: E402
import telegram_post  # noqa: E402
import telethon_auth  # noqa: E402
import telethon_scraper  # noqa: E402


class ScriptContractTests(unittest.TestCase):
    def run_script(self, relative_path: str, *args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(ROOT / relative_path), *args],
            check=False,
            capture_output=True,
            text=True,
        )

    def test_telethon_auth_parser_accepts_no_args(self) -> None:
        parser = telethon_auth.build_parser()
        parsed = parser.parse_args([])
        self.assertEqual(vars(parsed), {})

    def test_telethon_auth_failure_is_structured(self) -> None:
        env_path = ROOT / ".env"
        backup_path = ROOT / f".env.test-backup.{uuid.uuid4().hex}"
        renamed = False

        if env_path.exists():
            if backup_path.exists():
                self.fail(f"Refusing to overwrite existing backup path: {backup_path}")
            try:
                env_path.rename(backup_path)
            except FileExistsError as exc:
                self.fail(f"Backup path already exists while moving .env: {exc}")
            except OSError as exc:
                self.fail(f"Could not move .env out of the way for the auth contract test: {exc}")
            renamed = True

        try:
            result = self.run_script("scripts/telethon_auth.py")
        finally:
            if renamed and backup_path.exists():
                try:
                    backup_path.rename(env_path)
                except OSError as exc:
                    self.fail(f"Could not restore .env after the auth contract test: {exc}")

        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        payload = json.loads(result.stdout)
        self.assertEqual(payload["error"], "config_error")
        self.assertFalse(payload["success"])
        self.assertIn("reason", payload)
        self.assertTrue(payload["reason"])

    def test_telethon_scraper_parser_defaults_to_json_output(self) -> None:
        parser = telethon_scraper.build_parser()
        parsed = parser.parse_args(["--channel", "@source"])
        self.assertEqual(parsed.channel, "@source")
        self.assertEqual(parsed.since, "15m")
        self.assertEqual(parsed.output, "json")

    def test_telethon_scraper_invalid_since_is_structured(self) -> None:
        result = self.run_script("scripts/telethon_scraper.py", "--channel=@source", "--since=soon")
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(
            json.loads(result.stdout),
            {
                "error": "invalid_input",
                "reason": '--since must use the format "<number>m" or "<number>h".',
                "success": False,
            },
        )

    def test_telegram_post_requires_photo_array(self) -> None:
        with self.assertRaises(ValueError):
            telegram_post.parse_photo_paths('{"photo":"bad"}')

    def test_telegram_post_accepts_photo_array(self) -> None:
        self.assertEqual(telegram_post.parse_photo_paths('["/tmp/a.jpg"]'), ["/tmp/a.jpg"])

    def test_telegram_post_rejects_missing_files(self) -> None:
        with self.assertRaises(ValueError):
            telegram_post.validate_photo_paths(["/tmp/does-not-exist.jpg"])

    def test_telegram_post_rejects_empty_files(self) -> None:
        with self.assertRaises(ValueError):
            telegram_post.validate_photo_paths([])

    def test_generate_pdf_requires_array_payload(self) -> None:
        with self.assertRaises(ValueError):
            generate_pdf.parse_posts('{"item":"bad"}')

    def test_generate_pdf_accepts_today_keyword(self) -> None:
        self.assertIsNotNone(generate_pdf.parse_catalog_date("today"))

    def test_telegram_post_invalid_input_is_structured(self) -> None:
        result = self.run_script(
            "scripts/telegram_post.py",
            "--channel=@target",
            "--caption=Test",
            "--photos={}",
        )
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(json.loads(result.stdout), {
            "error": "invalid_input",
            "reason": "--photos must be a JSON array of strings.",
            "success": False,
        })

    def test_telegram_post_missing_env_is_structured(self) -> None:
        env_path = ROOT / ".env"
        backup_path = ROOT / f".env.test-backup.{uuid.uuid4().hex}"
        renamed = False

        if env_path.exists():
            if backup_path.exists():
                self.fail(f"Refusing to overwrite existing backup path: {backup_path}")
            try:
                env_path.rename(backup_path)
            except FileExistsError as exc:
                self.fail(f"Backup path already exists while moving .env: {exc}")
            except OSError as exc:
                self.fail(f"Could not move .env out of the way for the telegram post contract test: {exc}")
            renamed = True

        image_file = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
        image_file_path = image_file.name
        image_file.close()

        try:
            result = subprocess.run(
                [
                    sys.executable,
                    str(ROOT / "scripts" / "telegram_post.py"),
                    "--channel=@target",
                    "--caption=Test",
                    f'--photos=["{image_file_path}"]',
                ],
                check=False,
                capture_output=True,
                text=True,
                env={"PATH": os.environ.get("PATH", "")},
            )
        finally:
            Path(image_file_path).unlink(missing_ok=True)
            if renamed and backup_path.exists():
                try:
                    backup_path.rename(env_path)
                except OSError as exc:
                    self.fail(f"Could not restore .env after the telegram post contract test: {exc}")

        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        payload = json.loads(result.stdout)
        self.assertEqual(payload["error"], "config_error")
        self.assertFalse(payload["success"])
        self.assertIn("reason", payload)
        self.assertTrue(payload["reason"])

    def test_generate_pdf_invalid_json_is_structured(self) -> None:
        result = self.run_script(
            "scripts/generate_pdf.py",
            "--date=today",
            "--data={}",
        )
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        self.assertEqual(json.loads(result.stdout), {
            "error": "invalid_input",
            "phase": "phase_0_scaffold",
            "reason": "--data must be a JSON array.",
            "success": False,
        })

    def test_generate_pdf_invalid_date_is_structured(self) -> None:
        result = self.run_script(
            "scripts/generate_pdf.py",
            "--date=bad-date",
            "--data=[]",
        )
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)
        payload = json.loads(result.stdout)
        self.assertEqual(payload["error"], "invalid_input")
        self.assertEqual(payload["phase"], "phase_0_scaffold")
        self.assertFalse(payload["success"])
        self.assertIn("Invalid isoformat string", payload["reason"])


if __name__ == "__main__":
    unittest.main()
