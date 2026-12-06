# TradeTracker

Modern trading journal dashboard built with Next.js, Tailwind CSS, shadcn/ui, Lucide icons, and Recharts.

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Features

- Dark slate finance theme with emerald profit / rose loss styling
- Sidebar navigation with mobile sheet drawer
- KPI metric cards, equity area chart, asset donut chart
- Trade log with local persistence (no auto-seeded demo trades)

## Options backtesting data

Backtests under `/options/backtesting` price index options through `src/services/backtest.ts`. That service asks `getHistoryAdapter()` in `src/lib/backtest/sessions.ts` for daily sessions, then runs the pure engine in `src/lib/backtest/engine.ts`.

The default adapter, `mockHistoryAdapter`, builds a deterministic spot path for NIFTY, BANKNIFTY, FINNIFTY, SENSEX, and MIDCPNIFTY. It is sample data, not exchange history. Saved strategies and runs live in per-user `localStorage` (`swingtradinglog_backtests_v1_<userId>`).

To use a real source, implement `OptionsHistoryAdapter` so `sessions({ underlying, from, to })` returns one `TradingSession` per cash session, with 5-minute `bars` of `{ minute, spot }` (`minute` is minutes from midnight, IST). Then call `setHistoryAdapter(yourAdapter)` once at startup, before a run. Keep option marks inside the engine, or replace `optionMark` in `src/lib/backtest/pricing.ts` if the feed already includes historical option prices. Lot size, strike step, and expiry weekday live in `UNDERLYING_SPECS`.
