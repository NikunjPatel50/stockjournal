#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

eval "$(node --input-type=module <<'NODE'
import { spawnSync } from "node:child_process";
import { databaseTargetFromEnv } from "./scripts/lib/parse-database-url.mjs";

const target = databaseTargetFromEnv();
if (!target) {
  process.stdout.write('NEEDS_TUNNEL=0\n');
  process.exit(0);
}

const local =
  target.host === "127.0.0.1" || target.host === "localhost";
if (!local) {
  process.stdout.write("NEEDS_TUNNEL=0\n");
  process.exit(0);
}

const auto = process.env.DEV_DB_TUNNEL_AUTO !== "0";
const check = spawnSync(
  "pg_isready",
  ["-h", "127.0.0.1", "-p", String(target.port), "-q"],
  { stdio: "ignore" }
);
const up = check.status === 0;

if (up) {
  process.stdout.write(`NEEDS_TUNNEL=0\nDB_PORT=${target.port}\n`);
} else if (auto) {
  process.stdout.write(`NEEDS_TUNNEL=1\nDB_PORT=${target.port}\n`);
} else {
  console.error(
    `Postgres is not reachable at 127.0.0.1:${target.port}.` +
      " Run: npm run db:tunnel:start  (or set DEV_DB_TUNNEL_AUTO=1)"
  );
  process.exit(1);
}
NODE
)"

if [[ "${NEEDS_TUNNEL:-0}" == "1" ]]; then
  echo "Starting database tunnel for 127.0.0.1:${DB_PORT:-15432}…"
  bash "$ROOT/scripts/db-tunnel.sh" start
fi

exec npx next dev "$@"