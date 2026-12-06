import { parseTime } from "@/lib/backtest/time";
import type { BacktestStrategyConfig } from "@/lib/backtest/types";

export function validateStrategy(config: BacktestStrategyConfig) {
  const errors: string[] = [];
  if (!config.name.trim()) errors.push("Strategy name is required");
  if (config.startDate >= config.endDate) {
    errors.push("Start date must be before end date");
  }
  if (!(config.capital > 0)) errors.push("Capital must be positive");
  if (config.legs.length === 0) errors.push("Strategy must have at least one leg");
  if (config.entry.days.length === 0) errors.push("Choose at least one entry day");
  const entryMinute = parseTime(config.entry.time);
  const exitMinute = parseTime(config.exit.time);
  if (!Number.isFinite(entryMinute) || !Number.isFinite(exitMinute)) {
    errors.push("Entry and exit times must be valid");
  } else if (entryMinute >= exitMinute) {
    errors.push("Entry time must be before exit time");
  }
  if (config.sizing.mode === "lots" && !(config.sizing.lots > 0)) {
    errors.push("Lot size must be positive");
  }
  if (config.sizing.mode === "capital_pct" && !(config.sizing.capitalPct > 0)) {
    errors.push("Capital allocation must be positive");
  }
  for (const leg of config.legs) {
    if (!(leg.lots > 0)) errors.push("Each leg needs at least one lot");
    if (leg.strike.mode === "offset" && !Number.isFinite(leg.strike.offset)) {
      errors.push("Strike offset must be a number");
    }
    if (leg.strike.mode === "premium" && !(leg.strike.target > 0)) {
      errors.push("Premium target must be positive");
    }
    if (leg.strike.mode === "delta" && !Number.isFinite(leg.strike.target)) {
      errors.push("Delta target must be a number");
    }
  }
  if (config.exit.stopLoss.enabled && !(config.exit.stopLoss.value > 0)) {
    errors.push("Stop-loss must be positive");
  }
  if (config.exit.target.enabled && !(config.exit.target.value > 0)) {
    errors.push("Target must be positive");
  }
  if (config.exit.trailing.enabled) {
    if (!(config.exit.trailing.activateAfter > 0)) {
      errors.push("Trailing activation must be positive");
    }
    if (!(config.exit.trailing.trailBy > 0)) {
      errors.push("Trailing distance must be positive");
    }
  }
  if (config.exit.combinedSl.enabled && !(config.exit.combinedSl.value > 0)) {
    errors.push("Combined stop-loss must be positive");
  }
  if (config.exit.combinedTarget.enabled && !(config.exit.combinedTarget.value > 0)) {
    errors.push("Combined target must be positive");
  }
  if (config.reentry.enabled && config.reentry.maxCount < 1) {
    errors.push("Re-entry count must be at least 1");
  }
  if (config.costs.brokeragePerOrder < 0) errors.push("Brokerage cannot be negative");
  if (config.costs.slippagePoints < 0) errors.push("Slippage cannot be negative");
  if (config.costs.sttPct < 0 || config.costs.exchangePct < 0) {
    errors.push("Charges cannot be negative");
  }
  return errors;
}
