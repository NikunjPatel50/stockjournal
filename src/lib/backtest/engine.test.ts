import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/backtest/engine";
import { createStrategyConfig } from "@/lib/backtest/defaults";
import type { TradingSession } from "@/lib/backtest/sessions";
import type { BacktestLeg } from "@/lib/backtest/types";

function session(date: string, spots: [number, number][]): TradingSession {
  return {
    date,
    weekday: 4,
    open: spots[0][1],
    close: spots[spots.length - 1][1],
    bars: spots.map(([minute, spot]) => ({ minute, spot })),
  };
}

function shortCall(id = "leg-1"): BacktestLeg {
  return {
    id,
    action: "SELL",
    optionType: "CE",
    strike: { mode: "offset", offset: -2 },
    lots: 1,
    expiry: "current",
  };
}

function baseConfig(legs: BacktestLeg[]) {
  return createStrategyConfig({
    id: "test",
    underlying: "NIFTY",
    expiryCycle: "weekly",
    startDate: "2026-08-06",
    endDate: "2026-08-07",
    capital: 100_000,
    sizing: { mode: "lots", lots: 1, capitalPct: 10 },
    legs,
    entry: { time: "09:20", days: [4], expiryDay: "any" },
    exit: {
      time: "15:15",
      stopLoss: { enabled: false, mode: "points", value: 30 },
      target: { enabled: false, mode: "points", value: 30 },
      trailing: { enabled: false, activateAfter: 1000, trailBy: 500 },
      combinedSl: { enabled: false, value: 1000 },
      combinedTarget: { enabled: false, value: 1000 },
    },
    reentry: { enabled: false, maxCount: 1 },
    costs: { brokeragePerOrder: 0, sttPct: 0, exchangePct: 0, slippagePoints: 0 },
  });
}

describe("backtest engine", () => {
  it("books a short call loss when premium rises into the stop", () => {
    const config = baseConfig([shortCall()]);
    config.exit.stopLoss = { enabled: true, mode: "points", value: 40 };
    const result = runBacktest(config, [
      session("2026-08-06", [
        [9 * 60 + 20, 24600],
        [9 * 60 + 30, 24650],
        [15 * 60 + 15, 24650],
      ]),
    ]);
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].exitReason).toBe("sl");
    expect(result.trades[0].legs[0].entryPrice).toBe(100);
    expect(result.trades[0].legs[0].exitPrice).toBe(150);
    expect(result.trades[0].pnl).toBe(-3750);
  });

  it("books a short call win when the target is reached", () => {
    const config = baseConfig([shortCall()]);
    config.exit.target = { enabled: true, mode: "points", value: 30 };
    const result = runBacktest(config, [
      session("2026-08-06", [
        [9 * 60 + 20, 24600],
        [9 * 60 + 40, 24550],
      ]),
    ]);
    expect(result.trades[0].exitReason).toBe("target");
    expect(result.trades[0].pnl).toBe(3750);
  });

  it("re-enters once after a stop and then exits on time", () => {
    const config = baseConfig([shortCall()]);
    config.exit.stopLoss = { enabled: true, mode: "points", value: 40 };
    config.reentry = { enabled: true, maxCount: 1 };
    const result = runBacktest(config, [
      session("2026-08-06", [
        [9 * 60 + 20, 24600],
        [9 * 60 + 30, 24650],
        [9 * 60 + 35, 24600],
        [15 * 60 + 15, 24600],
      ]),
    ]);
    expect(result.trades.map((trade) => trade.exitReason)).toEqual(["sl", "expiry"]);
    expect(result.trades[1].reentryIndex).toBe(1);
    expect(result.trades[1].pnl).toBe(0);
  });

  it("subtracts brokerage from a flat trade", () => {
    const config = baseConfig([shortCall()]);
    config.costs.brokeragePerOrder = 20;
    const result = runBacktest(config, [
      session("2026-08-06", [
        [9 * 60 + 20, 24600],
        [15 * 60 + 15, 24600],
      ]),
    ]);
    expect(result.trades[0].grossPnl).toBe(0);
    expect(result.trades[0].costs).toBe(40);
    expect(result.trades[0].pnl).toBe(-40);
    expect(result.summary.netPnl).toBe(-40);
    expect(result.summary.grossPnl).toBe(0);
  });

  it("exits on a combined mark-to-market stop", () => {
    const config = baseConfig([shortCall()]);
    config.exit.combinedSl = { enabled: true, value: 1000 };
    const result = runBacktest(config, [
      session("2026-08-06", [
        [9 * 60 + 20, 24600],
        [9 * 60 + 45, 24620],
      ]),
    ]);
    expect(result.trades[0].exitReason).toBe("combined_sl");
    expect(result.trades[0].pnl).toBe(-1500);
  });

  it("stops when the run is cancelled", () => {
    const config = baseConfig([shortCall()]);
    const controller = new AbortController();
    controller.abort();
    expect(() =>
      runBacktest(
        config,
        [session("2026-08-06", [[9 * 60 + 20, 24600]])],
        { signal: controller.signal }
      )
    ).toThrowError(/cancelled/i);
  });
});
