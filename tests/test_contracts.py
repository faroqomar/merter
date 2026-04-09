from __future__ import annotations

import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared import contracts  # noqa: E402


def env_keys(path: Path) -> set[str]:
    keys: set[str] = set()
    for line in path.read_text().splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        keys.add(stripped.split("=", 1)[0].strip())
    return keys


class ContractTests(unittest.TestCase):
    def test_version_files_are_present(self) -> None:
        self.assertEqual((ROOT / ".nvmrc").read_text().strip(), "20")
        self.assertEqual((ROOT / ".python-version").read_text().strip(), "3.11")

    def test_root_env_example_covers_required_keys(self) -> None:
        keys = env_keys(ROOT / ".env.example")
        for env_key in contracts.ROOT_REQUIRED_ENV_VARS:
            self.assertIn(env_key, keys)
        for env_key in contracts.ROOT_OPTIONAL_ENV_VARS:
            self.assertIn(env_key, keys)

    def test_dashboard_env_example_covers_dashboard_keys(self) -> None:
        keys = env_keys(ROOT / "dashboard" / ".env.local.example")
        for env_key in contracts.DASHBOARD_ENV_VARS:
            self.assertIn(env_key, keys)

    def test_n8n_env_contract_includes_data_path_alignment(self) -> None:
        keys = env_keys(ROOT / ".env.example")
        self.assertIn("DATA_PATH", contracts.N8N_ENV_VARS)
        self.assertIn("DATA_PATH", keys)
        self.assertIn("DEFAULT_MARGIN", contracts.N8N_ENV_VARS)
        self.assertIn("DEFAULT_MARGIN_TYPE", contracts.N8N_ENV_VARS)
        self.assertEqual(contracts.DEFAULT_MARGIN_TYPES, ("fixed", "percentage", "same"))
        self.assertNotIn("MY_MARGIN", contracts.N8N_ENV_VARS)

    def test_env_examples_use_placeholder_values(self) -> None:
        root_env_text = (ROOT / ".env.example").read_text()
        dashboard_env_text = (ROOT / "dashboard" / ".env.local.example").read_text()
        self.assertIn("TELEGRAM_API_ID=<your_telegram_api_id>", root_env_text)
        self.assertIn("CONVEX_API_KEY=<your_convex_api_key>", root_env_text)
        self.assertIn("GEMINI_API_KEY=<your_gemini_api_key>", root_env_text)
        self.assertIn("N8N_API_KEY=<optional_n8n_api_key>", dashboard_env_text)

    def test_contract_registry_covers_all_critical_scopes(self) -> None:
        prefixes = {event.split(".", 1)[0] for event in contracts.CRITICAL_LOG_EVENTS}
        self.assertEqual(prefixes, {"python", "n8n", "convex", "dashboard"})

    def test_contract_registry_declares_required_fields(self) -> None:
        for event_name, fields in contracts.CRITICAL_LOG_EVENTS.items():
            self.assertTrue(fields, msg=f"{event_name} should declare required fields")

    def test_contract_registry_includes_phase_one_dedupe_events(self) -> None:
        self.assertIn("python.telethon_scraper.dedupe_hit", contracts.CRITICAL_LOG_EVENTS)
        self.assertIn("python.telethon_scraper.dedupe_check_failed", contracts.CRITICAL_LOG_EVENTS)

    def test_reserved_routes_and_tables_match_phase_zero_plan(self) -> None:
        self.assertEqual(
            contracts.DASHBOARD_ROUTES,
            ("/", "/review", "/posts", "/channels", "/catalogs", "/settings"),
        )
        self.assertEqual(contracts.CONVEX_TABLES, ("posts", "flows", "catalogs", "settings"))


if __name__ == "__main__":
    unittest.main()
