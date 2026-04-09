from __future__ import annotations

import os
from pathlib import Path

from _shared.contracts import DEFAULT_MARGIN_TYPES


class ConfigError(ValueError):
    """Raised when local script configuration is missing or invalid."""


def normalize_env_value(value: str) -> str:
    value = value.strip()
    is_quoted = len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}
    if not is_quoted and "#" in value:
        value = value.split("#", 1)[0].strip()
        is_quoted = len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}
    if is_quoted:
        quote_char = value[0]
        value = value[1:-1]
        value = value.replace(r"\\", "\\")
        if quote_char == '"':
            value = value.replace(r"\"", '"')
        else:
            value = value.replace(r"\'", "'")
    return value


def parse_simple_env_file(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw_line in env_path.read_text().splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        key, value = line.split("=", 1)
        key = key.strip()
        value = normalize_env_value(value)
        if not key:
            continue
        values[key] = value
    return values


def _load_simple_env_file(env_path: Path) -> None:
    for key, value in parse_simple_env_file(env_path).items():
        if key in os.environ:
            continue
        os.environ[key] = value


def load_root_env(repo_root: Path) -> None:
    env_path = repo_root / ".env"
    if not env_path.exists():
        return

    try:
        from dotenv import load_dotenv
    except ImportError:
        _load_simple_env_file(env_path)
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


def require_choice_env(name: str, allowed_values: tuple[str, ...]) -> str:
    value = require_env(name)
    if value not in allowed_values:
        allowed = ", ".join(allowed_values)
        raise ConfigError(f"Env var {name} must be one of: {allowed}.")
    return value


def require_default_margin_type_env(name: str = "DEFAULT_MARGIN_TYPE") -> str:
    return require_choice_env(name, DEFAULT_MARGIN_TYPES)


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
