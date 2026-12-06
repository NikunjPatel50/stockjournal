import type { OptionRight } from "@/lib/backtest/types";

const VOL = 0.16;
const RATE = 0.06;

export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function intrinsic(spot: number, strike: number, type: OptionRight) {
  return type === "CE" ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
}

function normCdf(x: number) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * ax);
  const erf =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-ax * ax));
  return 0.5 * (1 + sign * erf);
}

export function blackScholes(input: {
  spot: number;
  strike: number;
  years: number;
  type: OptionRight;
  vol?: number;
}) {
  const vol = input.vol ?? VOL;
  const t = Math.max(input.years, 1 / 365 / 24);
  const sqrtT = Math.sqrt(t);
  const d1 =
    (Math.log(input.spot / input.strike) + (RATE + 0.5 * vol * vol) * t) /
    (vol * sqrtT);
  const d2 = d1 - vol * sqrtT;
  if (input.type === "CE") {
    return input.spot * normCdf(d1) - input.strike * Math.exp(-RATE * t) * normCdf(d2);
  }
  return input.strike * Math.exp(-RATE * t) * normCdf(-d2) - input.spot * normCdf(-d1);
}

export function optionDelta(input: {
  spot: number;
  strike: number;
  years: number;
  type: OptionRight;
}) {
  const t = Math.max(input.years, 1 / 365 / 24);
  const d1 =
    (Math.log(input.spot / input.strike) + (RATE + 0.5 * VOL * VOL) * t) /
    (VOL * Math.sqrt(t));
  const call = normCdf(d1);
  return input.type === "CE" ? call : call - 1;
}

/** Expiry-day marks are intrinsic so stop and target tests stay exact. */
export function optionMark(input: {
  spot: number;
  strike: number;
  type: OptionRight;
  dteDays: number;
}) {
  if (input.dteDays <= 0) {
    return roundMoney(intrinsic(input.spot, input.strike, input.type));
  }
  const price = blackScholes({
    spot: input.spot,
    strike: input.strike,
    years: input.dteDays / 365,
    type: input.type,
  });
  return roundMoney(Math.max(price, 0.05));
}
