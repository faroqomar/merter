from __future__ import annotations

import os
import sys
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared.env import (  # noqa: E402
    ConfigError,
    load_root_env,
    require_absolute_dir_env,
    require_default_margin_type_env,
)


@contextmanager
def without_dotenv():
    original_import = __import__

    def fake_import(name, *args, **kwargs):
        if name == "dotenv":
            raise ImportError("dotenv unavailable")
        return original_import(name, *args, **kwargs)

    with patch.dict(sys.modules, {"dotenv": None}):
        with patch("builtins.__import__", side_effect=fake_import):
            yield


@contextmanager
def temp_env_var(key: str):
    old_value = os.environ.pop(key, None)
    try:
        yield
    finally:
        os.environ.pop(key, None)
        if old_value is not None:
            os.environ[key] = old_value


class EnvTests(unittest.TestCase):
    def test_load_root_env_falls_back_without_python_dotenv(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            repo_root = Path(tmpdir)
            env_path = repo_root / ".env"
            env_path.write_text("TEST_PHASE2_KEY=loaded_from_env_file\n")

            with temp_env_var("TEST_PHASE2_KEY"), without_dotenv():
                load_root_env(repo_root)

            self.assertEqual(os.environ.get("TEST_PHASE2_KEY"), None)

            with temp_env_var("TEST_PHASE2_KEY"):
                with without_dotenv():
                    load_root_env(repo_root)
                self.assertEqual(os.environ.get("TEST_PHASE2_KEY"), "loaded_from_env_file")

    def test_load_root_env_fallback_strips_quotes_and_export_prefix(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            repo_root = Path(tmpdir)
            env_path = repo_root / ".env"
            env_path.write_text('export TEST_QUOTED_KEY="quoted value"\n')

            with temp_env_var("TEST_QUOTED_KEY"), without_dotenv():
                load_root_env(repo_root)
                self.assertEqual(os.environ.get("TEST_QUOTED_KEY"), "quoted value")

    def test_load_root_env_fallback_strips_inline_comments_for_unquoted_values(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            repo_root = Path(tmpdir)
            env_path = repo_root / ".env"
            env_path.write_text("TEST_COMMENTED_KEY=value # comment\n")

            with temp_env_var("TEST_COMMENTED_KEY"), without_dotenv():
                load_root_env(repo_root)
                self.assertEqual(os.environ.get("TEST_COMMENTED_KEY"), "value")

    def test_load_root_env_fallback_unescapes_quoted_content(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            repo_root = Path(tmpdir)
            env_path = repo_root / ".env"
            env_path.write_text(r'TEST_ESCAPED_KEY="foo\"bar\\baz"' "\n")

            with temp_env_var("TEST_ESCAPED_KEY"), without_dotenv():
                load_root_env(repo_root)
                self.assertEqual(os.environ.get("TEST_ESCAPED_KEY"), 'foo"bar\\baz')

    def test_require_default_margin_type_env_rejects_invalid_values(self) -> None:
        with temp_env_var("DEFAULT_MARGIN_TYPE"):
            os.environ["DEFAULT_MARGIN_TYPE"] = "bad"
            with self.assertRaisesRegex(ConfigError, "must be one of: fixed, percentage, same"):
                require_default_margin_type_env()

    def test_require_absolute_dir_env_rejects_missing_directory(self) -> None:
        missing_path = Path(tempfile.gettempdir()) / "merter-missing-dir-for-test"
        old_value = os.environ.get("TEST_DIR")
        os.environ["TEST_DIR"] = str(missing_path)
        try:
            with self.assertRaisesRegex(ConfigError, "must point to an existing directory"):
                require_absolute_dir_env("TEST_DIR")
        finally:
            if old_value is None:
                os.environ.pop("TEST_DIR", None)
            else:
                os.environ["TEST_DIR"] = old_value

    def test_require_absolute_dir_env_accepts_writable_directory(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            old_value = os.environ.get("TEST_DIR")
            os.environ["TEST_DIR"] = tmpdir
            try:
                self.assertEqual(require_absolute_dir_env("TEST_DIR"), Path(tmpdir))
            finally:
                if old_value is None:
                    os.environ.pop("TEST_DIR", None)
                else:
                    os.environ["TEST_DIR"] = old_value


if __name__ == "__main__":
    unittest.main()
