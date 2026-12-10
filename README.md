# TradeTracker

Modern trading journal dashboard built with Next.js, Tailwind CSS, shadcn/ui, Lucide icons, and Recharts.

## Setup

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL, BETTER_AUTH_SECRET, etc.
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Local database (VPS tunnel)

Auth and app data use Postgres on the production VPS. For local dev, point `DATABASE_URL` at `127.0.0.1:15432` (see `.env.example`) and either:

- **`npm run dev`** — checks Postgres and starts an SSH tunnel automatically when needed, or
- **`npm run db:tunnel:start`** — tunnel only (then `npm run dev:next` if you prefer plain Next.js).

Tunnel settings: `DEV_DB_TUNNEL_HOST` (default `root@195.35.7.208`), `DEV_DB_TUNNEL_AUTO=0` to disable auto-start. Requires `pg_isready` and SSH access to the VPS.

## Features

- Dark slate finance theme with emerald profit / rose loss styling
- Sidebar navigation with mobile sheet drawer
- KPI metric cards, equity area chart, asset donut chart
- Trade log with local persistence (no auto-seeded demo trades)

## Options backtesting data

Backtests under `/options/backtesting` price index options through `src/services/backtest.ts`. That service asks `getHistoryAdapter()` in `src/lib/backtest/sessions.ts` for daily sessions, then runs the pure engine in `src/lib/backtest/engine.ts`.

The default adapter, `mockHistoryAdapter`, builds a deterministic spot path for NIFTY, BANKNIFTY, FINNIFTY, SENSEX, and MIDCPNIFTY. It is sample data, not exchange history. Saved strategies and runs live in per-user `localStorage` (`swingtradinglog_backtests_v1_<userId>`).

To use a real source, implement `OptionsHistoryAdapter` so `sessions({ underlying, from, to })` returns one `TradingSession` per cash session, with 5-minute `bars` of `{ minute, spot }` (`minute` is minutes from midnight, IST). Then call `setHistoryAdapter(yourAdapter)` once at startup, before a run. Keep option marks inside the engine, or replace `optionMark` in `src/lib/backtest/pricing.ts` if the feed already includes historical option prices. Lot size, strike step, and expiry weekday live in `UNDERLYING_SPECS`.
