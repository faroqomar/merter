from __future__ import annotations

import os
from pathlib import Path


class ConfigError(ValueError):
    """Raised when local script configuration is missing or invalid."""


def load_root_env(repo_root: Path) -> None:
    env_path = repo_root / ".env"
    if not env_path.exists():
        return

    try:
        from dotenv import load_dotenv
    except ImportError:
        return

    load_dotenv(env_path, override=False)


def require_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise ConfigError(f"Missing required env var: {name}")
    return value


def require_int_env(name: str) -> int:
    raw_value = require_env(name)
    try:
        return int(raw_value)
    except ValueError as exc:
        raise ConfigError(f"Env var {name} must be an integer.") from exc


def require_absolute_dir_env(name: str) -> Path:
    raw_value = require_env(name)
    path = Path(raw_value)
    if not path.is_absolute():
        raise ConfigError(f"Env var {name} must be an absolute path.")
    if not path.exists():
        raise ConfigError(f"Env var {name} must point to an existing directory.")
    if not path.is_dir():
        raise ConfigError(f"Env var {name} must point to a directory.")
    if not os.access(path, os.W_OK):
        raise ConfigError(f"Env var {name} must point to a writable directory.")
    return path
