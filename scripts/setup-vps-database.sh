#!/usr/bin/env bash
# Run on the VPS after Postgres is running. Requires psql and DATABASE_URL in the environment.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Export DATABASE_URL first (postgres://user:pass@127.0.0.1:5432/swingtradinglog)"
  exit 1
fi

echo "Applying public schema…"
psql "$DATABASE_URL" -f "$ROOT/db/migrations/001_public_schema.sql"

echo "Better Auth tables…"
cd "$ROOT"
npx @better-auth/cli migrate --config ./src/lib/auth.ts -y

echo "Database ready."