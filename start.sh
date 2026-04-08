#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FAILURES=0
NODE_REQUIRED_MAJOR=20
PYTHON_REQUIRED_MINOR=11

log_json() {
  local level="$1"
  local event="$2"
  local message="$3"
  printf '{"component":"local.start","event":"%s","level":"%s","message":"%s"}\n' "$event" "$level" "$message" >&2
}

check_command() {
  local command_name="$1"
  if command -v "$command_name" >/dev/null 2>&1; then
    log_json "INFO" "local.start.command_ok" "Found ${command_name}"
  else
    log_json "ERROR" "local.start.command_missing" "Missing ${command_name}"
    return 1
  fi
}

ensure_dir() {
  local dir_path="$1"
  mkdir -p "$dir_path"
  log_json "INFO" "local.start.directory_ready" "Ready ${dir_path#$ROOT_DIR/}"
}

warn_if_missing() {
  local file_path="$1"
  if [[ -f "$file_path" ]]; then
    log_json "INFO" "local.start.file_present" "Found ${file_path#$ROOT_DIR/}"
  else
    log_json "WARN" "local.start.file_missing" "Missing ${file_path#$ROOT_DIR/}"
  fi
}

validate_absolute_path() {
  local candidate="$1"
  [[ "$candidate" = /* ]]
}

check_root_env_file() {
  local env_file="$ROOT_DIR/.env"
  if [[ ! -f "$env_file" ]]; then
    log_json "ERROR" "local.start.env_missing" "Missing .env"
    return 1
  fi

  local python_command
  python_command="$(find_python_command)"
  if [[ -z "$python_command" ]]; then
    log_json "ERROR" "local.start.env_unchecked" "Cannot validate .env without Python 3.11+"
    return 1
  fi

  if "$python_command" - "$env_file" <<'PY'
from pathlib import Path
import sys

env_path = Path(sys.argv[1])
required = (
    "TELEGRAM_API_ID",
    "TELEGRAM_API_HASH",
    "TELEGRAM_SESSION_NAME",
    "TELEGRAM_BOT_TOKEN",
    "CONVEX_URL",
    "CONVEX_API_KEY",
    "GEMINI_API_KEY",
    "DEFAULT_MARGIN",
    "DEFAULT_MARGIN_TYPE",
    "SCRIPTS_PATH",
    "DATA_PATH",
    "N8N_PORT",
)

values: dict[str, str] = {}
for raw_line in env_path.read_text().splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    values[key.strip()] = value.strip()

missing = [key for key in required if not values.get(key)]
if missing:
    print(",".join(missing))
    raise SystemExit(1)
PY
  then
    :
  else
    log_json "ERROR" "local.start.env_incomplete" "Root .env is missing one or more required values"
    return 1
  fi

  local scripts_path
  local data_path
  scripts_path="$("$python_command" - "$env_file" <<'PY'
from pathlib import Path
import sys

env_path = Path(sys.argv[1])
for raw_line in env_path.read_text().splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    if key.strip() == "SCRIPTS_PATH":
        print(value.strip())
        break
PY
)"
  data_path="$("$python_command" - "$env_file" <<'PY'
from pathlib import Path
import sys

env_path = Path(sys.argv[1])
for raw_line in env_path.read_text().splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    key, value = line.split("=", 1)
    if key.strip() == "DATA_PATH":
        print(value.strip())
        break
PY
)"

  if ! validate_absolute_path "$scripts_path"; then
    log_json "ERROR" "local.start.env_invalid_scripts_path" "SCRIPTS_PATH must be absolute"
    return 1
  fi

  if ! validate_absolute_path "$data_path"; then
    log_json "ERROR" "local.start.env_invalid_data_path" "DATA_PATH must be absolute"
    return 1
  fi

  log_json "INFO" "local.start.env_ok" "Required root .env values are present"
}

check_python_version() {
  local python_command
  python_command="$(find_python_command)"
  if [[ -z "$python_command" ]]; then
    log_json "ERROR" "local.start.python_missing" "No Python 3.11+ interpreter found"
    return 1
  fi

  if "$python_command" - <<PY
import sys

required = (3, ${PYTHON_REQUIRED_MINOR})
if sys.version_info < required:
    raise SystemExit(1)
PY
  then
    log_json "INFO" "local.start.python_ok" "Python 3.11+ detected via ${python_command}"
  else
    log_json "ERROR" "local.start.python_mismatch" "Python 3.11+ is required"
    return 1
  fi
}

check_pip() {
  local python_command
  python_command="$(find_python_command)"
  if [[ -z "$python_command" ]]; then
    log_json "ERROR" "local.start.pip_missing" "No Python 3.11+ interpreter available for pip"
    return 1
  fi

  if "$python_command" -m pip --version >/dev/null; then
    log_json "INFO" "local.start.pip_ok" "${python_command} -m pip is available"
  else
    log_json "ERROR" "local.start.pip_missing" "python -m pip is not available"
    return 1
  fi
}

find_python_command() {
  local candidate
  for candidate in python3.11 python3 python; do
    if ! command -v "$candidate" >/dev/null 2>&1; then
      continue
    fi
    if "$candidate" - <<PY
import sys
raise SystemExit(0 if sys.version_info >= (3, ${PYTHON_REQUIRED_MINOR}) else 1)
PY
    then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  return 1
}

check_node_version() {
  local raw_version
  raw_version="$(node --version)"
  local major
  major="${raw_version#v}"
  major="${major%%.*}"
  if (( major < NODE_REQUIRED_MAJOR )); then
    log_json "ERROR" "local.start.node_version_unsupported" "Node ${NODE_REQUIRED_MAJOR}+ is required"
    return 1
  fi
  log_json "INFO" "local.start.node_version_ok" "Node ${raw_version} detected"
}

log_json "INFO" "local.start.preflight_begin" "Running local preflight checks"

for command_name in node npm git n8n pm2; do
  if ! check_command "$command_name"; then
    FAILURES=$((FAILURES + 1))
  fi
done

if ! check_node_version; then
  FAILURES=$((FAILURES + 1))
fi

if ! check_python_version; then
  FAILURES=$((FAILURES + 1))
fi

if ! check_pip; then
  FAILURES=$((FAILURES + 1))
fi

ensure_dir "$ROOT_DIR/.local/telegram"
ensure_dir "$ROOT_DIR/data/media"
ensure_dir "$ROOT_DIR/data/catalogs"
ensure_dir "$ROOT_DIR/data/fonts"
ensure_dir "$ROOT_DIR/dashboard/app"
ensure_dir "$ROOT_DIR/dashboard/convex"

warn_if_missing "$ROOT_DIR/.env"
warn_if_missing "$ROOT_DIR/dashboard/.env.local"

if ! check_root_env_file; then
  FAILURES=$((FAILURES + 1))
fi

cat >&2 <<'EOF'
{"component":"local.start","event":"local.start.next_steps","level":"INFO","steps":["1. Copy .env.example to .env and fill local values","2. Run the validated Python 3.11+ command against scripts/telethon_auth.py to create the Telethon session","3. Run scripts/telethon_scraper.py manually against a joined source channel to verify media downloads and JSON output","4. Bootstrap Convex from dashboard/ before starting Phase 2 flow work"]}
EOF

if (( FAILURES > 0 )); then
  log_json "ERROR" "local.start.preflight_failed" "Local preflight found blocking issues"
  exit 1
fi

log_json "INFO" "local.start.preflight_complete" "Local preflight checks completed"
