from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from _shared.env import ConfigError, require_absolute_dir_env  # noqa: E402


class EnvTests(unittest.TestCase):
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
