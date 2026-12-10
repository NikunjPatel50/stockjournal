#!/usr/bin/env bash
# SSH tunnel: local Postgres port -> VPS Postgres (for local dev with DATABASE_URL on 127.0.0.1).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_FILE="$ROOT/.local/db-tunnel.pid"
ENV_FILE="$ROOT/.env.local"

VPS_SSH="${DEV_DB_TUNNEL_HOST:-root@195.35.7.208}"
LOCAL_PORT="${DEV_DB_TUNNEL_LOCAL_PORT:-}"
REMOTE_HOST="${DEV_DB_TUNNEL_REMOTE_HOST:-127.0.0.1}"
REMOTE_PORT="${DEV_DB_TUNNEL_REMOTE_PORT:-5432}"

if [[ -z "$LOCAL_PORT" && -f "$ENV_FILE" ]]; then
  LOCAL_PORT="$(cd "$ROOT" && node --input-type=module -e "
    import { databaseTargetFromEnv } from './scripts/lib/parse-database-url.mjs';
    const t = databaseTargetFromEnv();
    if (t && (t.host === '127.0.0.1' || t.host === 'localhost')) process.stdout.write(String(t.port));
  " 2>/dev/null || true)"
fi
LOCAL_PORT="${LOCAL_PORT:-15432}"

is_listening() {
  pg_isready -h 127.0.0.1 -p "$LOCAL_PORT" -q 2>/dev/null
}

listener_pid() {
  lsof -tiTCP:"$LOCAL_PORT" -sTCP:LISTEN 2>/dev/null | head -1
}

cmd="${1:-status}"

case "$cmd" in
  start)
    mkdir -p "$ROOT/.local"
    if is_listening; then
      echo "Database tunnel already listening on 127.0.0.1:${LOCAL_PORT}"
      pid="$(listener_pid || true)"
      if [[ -n "${pid:-}" ]]; then
        echo "$pid" > "$PID_FILE"
      fi
      exit 0
    fi
    if [[ -f "$PID_FILE" ]]; then
      old_pid="$(cat "$PID_FILE")"
      if kill -0 "$old_pid" 2>/dev/null; then
        echo "Stopping stale tunnel process $old_pid"
        kill "$old_pid" 2>/dev/null || true
      fi
      rm -f "$PID_FILE"
    fi
    echo "Opening SSH tunnel 127.0.0.1:${LOCAL_PORT} -> ${REMOTE_HOST}:${REMOTE_PORT} via ${VPS_SSH}"
    ssh -o ExitOnForwardFailure=yes -o ServerAliveInterval=60 -f -N \
      -L "${LOCAL_PORT}:${REMOTE_HOST}:${REMOTE_PORT}" \
      "$VPS_SSH"
    sleep 0.6
    if ! is_listening; then
      echo "Tunnel failed: nothing listening on 127.0.0.1:${LOCAL_PORT}" >&2
      echo "Check SSH access: ssh ${VPS_SSH}" >&2
      exit 1
    fi
    pid="$(listener_pid || true)"
    if [[ -n "${pid:-}" ]]; then
      echo "$pid" > "$PID_FILE"
    fi
    echo "Tunnel ready on 127.0.0.1:${LOCAL_PORT}"
    ;;
  stop)
    if [[ -f "$PID_FILE" ]]; then
      pid="$(cat "$PID_FILE")"
      if kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
        echo "Stopped tunnel (pid $pid)"
      fi
      rm -f "$PID_FILE"
    fi
    for_pid="$(listener_pid || true)"
    if [[ -n "${for_pid:-}" ]]; then
      kill "$for_pid" 2>/dev/null || true
      echo "Stopped listener on port ${LOCAL_PORT} (pid $for_pid)"
    fi
    if ! is_listening; then
      echo "No tunnel on 127.0.0.1:${LOCAL_PORT}"
    fi
    ;;
  status)
    if is_listening; then
      echo "up 127.0.0.1:${LOCAL_PORT} -> ${VPS_SSH} ${REMOTE_HOST}:${REMOTE_PORT}"
      exit 0
    fi
    echo "down (expected 127.0.0.1:${LOCAL_PORT})"
    exit 1
    ;;
  restart)
    "$0" stop
    "$0" start
    ;;
  *)
    echo "Usage: $0 {start|stop|status|restart}" >&2
    exit 2
    ;;
esac