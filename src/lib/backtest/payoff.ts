import { intrinsic } from "@/lib/backtest/pricing";
import { UNDERLYING_SPECS, type BacktestStrategyConfig } from "@/lib/backtest/types";

export type PayoffPoint = { spot: number; pnl: number };

/** Expiry payoff using each leg's strike rule as an ATM offset around a reference spot. */
export function strategyPayoff(
  config: BacktestStrategyConfig,
  referenceSpot?: number
): PayoffPoint[] {
  const spec = UNDERLYING_SPECS[config.underlying];
  const spot = referenceSpot ?? spec.spot;
  const atm = Math.round(spot / spec.step) * spec.step;
  const points: PayoffPoint[] = [];
  const span = spec.step * 16;
  for (let price = atm - span; price <= atm + span; price += spec.step) {
    let pnl = 0;
    for (const leg of config.legs) {
      const offset = leg.strike.mode === "offset" ? leg.strike.offset : 0;
      const strike = atm + offset * spec.step;
      const entry =
        leg.strike.mode === "premium"
          ? leg.strike.target
          : Math.max(spec.step * 0.4, Math.abs(spot - strike) * 0.08 + spec.step * 0.5);
      const mark = intrinsic(price, strike, leg.optionType);
      const direction = leg.action === "BUY" ? 1 : -1;
      const lots = Math.max(1, leg.lots) * (config.sizing.mode === "lots" ? config.sizing.lots : 1);
      pnl += direction * (mark - entry) * spec.lot * lots;
    }
    points.push({ spot: price, pnl: Math.round(pnl) });
  }
  return points;
}
