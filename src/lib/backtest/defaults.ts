import type { BacktestStrategyConfig } from "@/lib/backtest/types";

export function createStrategyConfig(
  patch: Partial<BacktestStrategyConfig> = {}
): BacktestStrategyConfig {
  const base: BacktestStrategyConfig = {
    id: crypto.randomUUID(),
    name: "Untitled strategy",
    description: "",
    tags: [],
    underlying: "NIFTY",
    expiryCycle: "weekly",
    startDate: "2026-08-03",
    endDate: "2026-08-28",
    capital: 500_000,
    sizing: { mode: "lots", lots: 1, capitalPct: 10 },
    legs: [],
    entry: { time: "09:20", days: [1, 2, 3, 4, 5], expiryDay: "any" },
    exit: {
      time: "15:15",
      stopLoss: { enabled: true, mode: "points", value: 30 },
      target: { enabled: true, mode: "points", value: 40 },
      trailing: { enabled: false, activateAfter: 2000, trailBy: 1000 },
      combinedSl: { enabled: false, value: 5000 },
      combinedTarget: { enabled: false, value: 8000 },
    },
    reentry: { enabled: false, maxCount: 1 },
    costs: {
      brokeragePerOrder: 20,
      sttPct: 0.0625,
      exchangePct: 0.053,
      slippagePoints: 0.5,
    },
  };
  return {
    ...base,
    ...patch,
    sizing: { ...base.sizing, ...patch.sizing },
    entry: { ...base.entry, ...patch.entry },
    exit: {
      ...base.exit,
      ...patch.exit,
      stopLoss: { ...base.exit.stopLoss, ...patch.exit?.stopLoss },
      target: { ...base.exit.target, ...patch.exit?.target },
      trailing: { ...base.exit.trailing, ...patch.exit?.trailing },
      combinedSl: { ...base.exit.combinedSl, ...patch.exit?.combinedSl },
      combinedTarget: { ...base.exit.combinedTarget, ...patch.exit?.combinedTarget },
    },
    reentry: { ...base.reentry, ...patch.reentry },
    costs: { ...base.costs, ...patch.costs },
  };
}
