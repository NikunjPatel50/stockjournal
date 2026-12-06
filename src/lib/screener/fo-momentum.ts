import { emaSeries } from "@/lib/screener/ema";
import type { ScreenerChartPoint } from "@/lib/screener/types";

/** Daily F&O momentum: aligned EMAs, RSI, and a breakout candle. */
export const FO_MOMENTUM_RULES = {
  rsiPeriod: 14,
  rsiMin: 60,
  breakoutLookback: 20,
  /** Breakout volume versus the average of the prior lookback bars. */
  minVolumeMultiple: 1.5,
  /** Body must be this share of the high-low range. */
  minBodyRatio: 0.55,
  /** Close must sit in the top of the candle. */
  maxUpperWickRatio: 0.25,
} as const;

export type FoMomentumHit = {
  price: number;
  changePercent: number | null;
  ema20: number;
  ema50: number;
  ema200: number;
  rsi: number;
  breakoutLevel: number;
  volumeMultiple: number;
};

type OhlcvBar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

function isOhlcv(point: ScreenerChartPoint): point is ScreenerChartPoint & OhlcvBar {
  return (
    point.open != null &&
    point.open > 0 &&
    point.high != null &&
    point.high > 0 &&
    point.low != null &&
    point.low > 0 &&
    point.volume != null &&
    point.volume > 0 &&
    point.close > 0
  );
}

function lastNumber(series: Array<number | null>): number | null {
  for (let index = series.length - 1; index >= 0; index -= 1) {
    const value = series[index];
    if (value != null && value > 0) return value;
  }
  return null;
}

/** Wilder RSI. Returns null until there are enough closes. */
export function wilderRsi(closes: number[], period: number): number | null {
  if (closes.length < period + 1) return null;

  let gain = 0;
  let loss = 0;
  for (let index = 1; index <= period; index += 1) {
    const change = closes[index] - closes[index - 1];
    if (change >= 0) gain += change;
    else loss -= change;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let index = period + 1; index < closes.length; index += 1) {
    const change = closes[index] - closes[index - 1];
    const up = change > 0 ? change : 0;
    const down = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + up) / period;
    avgLoss = (avgLoss * (period - 1) + down) / period;
  }

  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Latest daily bar qualifies when price is above a rising 20/50/200 EMA stack,
 * RSI is above 60, and the candle closes through the prior 20-session high
 * on at least 1.5× average volume with most of its range in the body.
 */
export function detectFoMomentum(
  chart: ScreenerChartPoint[]
): FoMomentumHit | null {
  const bars = chart.filter(isOhlcv);
  const minBars = 200 + FO_MOMENTUM_RULES.breakoutLookback;
  if (bars.length < minBars) return null;

  const closes = bars.map((bar) => bar.close);
  const price = closes[closes.length - 1] ?? 0;
  const ema20 = lastNumber(emaSeries(closes, 20));
  const ema50 = lastNumber(emaSeries(closes, 50));
  const ema200 = lastNumber(emaSeries(closes, 200));
  if (
    ema20 == null ||
    ema50 == null ||
    ema200 == null ||
    !(price > ema20 && price > ema50 && price > ema200) ||
    !(ema20 > ema50 && ema50 > ema200)
  ) {
    return null;
  }

  const rsi = wilderRsi(closes, FO_MOMENTUM_RULES.rsiPeriod);
  if (rsi == null || rsi <= FO_MOMENTUM_RULES.rsiMin) return null;

  const bar = bars[bars.length - 1];
  const prior = bars.slice(
    -(FO_MOMENTUM_RULES.breakoutLookback + 1),
    -1
  );
  if (!bar || prior.length < FO_MOMENTUM_RULES.breakoutLookback) return null;
  if (bar.close <= bar.open) return null;

  const range = bar.high - bar.low;
  if (range <= 0) return null;
  const bodyRatio = (bar.close - bar.open) / range;
  const upperWickRatio = (bar.high - bar.close) / range;
  if (bodyRatio < FO_MOMENTUM_RULES.minBodyRatio) return null;
  if (upperWickRatio > FO_MOMENTUM_RULES.maxUpperWickRatio) return null;

  const breakoutLevel = Math.max(...prior.map((point) => point.high));
  if (!Number.isFinite(breakoutLevel) || bar.close <= breakoutLevel) return null;

  const averageVolume =
    prior.reduce((sum, point) => sum + point.volume, 0) / prior.length;
  if (
    !(averageVolume > 0) ||
    bar.volume < averageVolume * FO_MOMENTUM_RULES.minVolumeMultiple
  ) {
    return null;
  }

  const previous = closes[closes.length - 2];
  const changePercent =
    previous != null && previous > 0
      ? ((price - previous) / previous) * 100
      : null;

  return {
    price: round2(price),
    changePercent:
      changePercent == null ? null : Math.round(changePercent * 100) / 100,
    ema20: round2(ema20),
    ema50: round2(ema50),
    ema200: round2(ema200),
    rsi: Math.round(rsi * 10) / 10,
    breakoutLevel: round2(breakoutLevel),
    volumeMultiple: Math.round((bar.volume / averageVolume) * 10) / 10,
  };
}
