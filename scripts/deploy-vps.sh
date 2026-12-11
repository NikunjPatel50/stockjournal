#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VPS="${VPS_SSH:-root@195.35.7.208}"
REMOTE_DIR="${VPS_APP_DIR:-/www/wwwroot/swingtradinglog}"
PM2_NAME="${PM2_APP_NAME:-swingtradinglog}"

rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .git \
  --exclude mobile --exclude .vercel --exclude .env.local \
  --exclude supabase/.temp --exclude tsconfig.tsbuildinfo --exclude .local \
  ./ "${VPS}:${REMOTE_DIR}/"

ssh "$VPS" "cd ${REMOTE_DIR} && npm ci && NODE_OPTIONS=--max-old-space-size=3072 npm run build && pm2 restart ${PM2_NAME} --update-env && pm2 save"

curl -s -o /dev/null -w "swingtradinglog.com/login → HTTP %{http_code}\n" https://swingtradinglog.com/login
echo "Done."
