/** TradingView Supertrend: ATR length 20, factor 10 on 1H bars. */
export const SUPERTREND_RULES = {
  length: 20,
  factor: 10,
  interval: "60m",
  sparklineBars: 48,
  /** Closed NSE 1H candles, skipping overnight and weekend gaps. */
  lookbackHours: 6,
} as const;

export type SupertrendDirection = "up" | "down";

export type SupertrendBar = {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type SupertrendPoint = {
  ts: number;
  close: number;
  supertrend: number;
  direction: SupertrendDirection;
};

export type SupertrendFlip = {
  direction: SupertrendDirection;
  supertrend: number;
  close: number;
  flippedAt: number;
  sparkline: SupertrendPoint[];
};

function money(value: number) {
  return Math.round(value * 100) / 100;
}

/** Wilder ATR (RMA of true range), same seed as TradingView `ta.atr`. */
export function wilderAtr(
  bars: SupertrendBar[],
  period: number
): Array<number | null> {
  const atr: Array<number | null> = bars.map(() => null);
  if (bars.length < period + 1) return atr;

  const tr: number[] = bars.map((bar, index) => {
    if (index === 0) return bar.high - bar.low;
    const prev = bars[index - 1]!.close;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - prev),
      Math.abs(bar.low - prev)
    );
  });

  let value = 0;
  for (let index = 1; index <= period; index += 1) {
    value += tr[index] ?? 0;
  }
  value /= period;
  atr[period] = value;
  for (let index = period + 1; index < tr.length; index += 1) {
    value = (value * (period - 1) + (tr[index] ?? 0)) / period;
    atr[index] = value;
  }
  return atr;
}

/**
 * TradingView `ta.supertrend`. Direction -1 is up (green), +1 is down (red).
 */
export function supertrendSeries(
  bars: SupertrendBar[],
  length: number = SUPERTREND_RULES.length,
  factor: number = SUPERTREND_RULES.factor
): Array<SupertrendPoint | null> {
  const atr = wilderAtr(bars, length);
  const points: Array<SupertrendPoint | null> = bars.map(() => null);
  let prevLower = 0;
  let prevUpper = 0;
  let prevSupertrend = 0;
  let prevDirection: 1 | -1 = 1;

  for (let index = 0; index < bars.length; index += 1) {
    const bar = bars[index]!;
    const atrValue = atr[index];
    if (atrValue == null || !(atrValue > 0)) continue;

    const mid = (bar.high + bar.low) / 2;
    let lower = mid - factor * atrValue;
    let upper = mid + factor * atrValue;
    const prevClose = index > 0 ? bars[index - 1]!.close : bar.close;

    if (prevLower > 0) {
      lower =
        lower > prevLower || prevClose < prevLower ? lower : prevLower;
    }
    if (prevUpper > 0) {
      upper =
        upper < prevUpper || prevClose > prevUpper ? upper : prevUpper;
    }

    let direction: 1 | -1 = prevDirection;
    const prevAtr = index > 0 ? atr[index - 1] : null;
    if (prevAtr == null) {
      direction = 1;
    } else if (prevSupertrend === prevUpper) {
      direction = bar.close > upper ? -1 : 1;
    } else {
      direction = bar.close < lower ? 1 : -1;
    }

    const supertrend = direction === -1 ? lower : upper;
    points[index] = {
      ts: bar.ts,
      close: money(bar.close),
      supertrend: money(supertrend),
      direction: direction === -1 ? "up" : "down",
    };
    prevLower = lower;
    prevUpper = upper;
    prevSupertrend = supertrend;
    prevDirection = direction;
  }

  return points;
}

function isConfirmedFlip(prior: SupertrendPoint, last: SupertrendPoint) {
  if (last.direction === prior.direction) return false;
  if (last.direction === "up") return last.close > prior.supertrend;
  return last.close < prior.supertrend;
}

/** Most recent Supertrend color change in the last six closed 1H session bars. */
export function detectSupertrendFlip(
  bars: SupertrendBar[],
  options?: { length?: number; factor?: number }
): SupertrendFlip | null {
  const length = options?.length ?? SUPERTREND_RULES.length;
  const factor = options?.factor ?? SUPERTREND_RULES.factor;
  const lookback = SUPERTREND_RULES.lookbackHours;
  const cutoffTs =
    bars.length >= lookback
      ? bars[bars.length - lookback]!.ts
      : (bars[0]?.ts ?? 0);
  const series = supertrendSeries(bars, length, factor);
  const sparkline = series
    .filter((point): point is SupertrendPoint => point != null)
    .slice(-SUPERTREND_RULES.sparklineBars);

  let hit: SupertrendFlip | null = null;
  let prior: SupertrendPoint | null = null;
  for (const point of series) {
    if (!point) continue;
    if (prior && isConfirmedFlip(prior, point) && point.ts >= cutoffTs) {
      hit = {
        direction: point.direction,
        supertrend: point.supertrend,
        close: point.close,
        flippedAt: point.ts,
        sparkline,
      };
    }
    prior = point;
  }
  return hit;
}
