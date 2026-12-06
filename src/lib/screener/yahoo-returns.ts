import { subDays } from "date-fns";
import { yahooSymbolForListingMarket } from "@/lib/equity-listing-markets";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import {
  emptyPeriodChanges,
  SCREENER_PERIODS,
  SCREENER_PERIOD_LOOKBACK_DAYS,
  type PeriodChanges,
  type ScreenerChartPoint,
} from "@/lib/screener/types";

const YAHOO_CHART_HOSTS = [
  "query1.finance.yahoo.com",
  "query2.finance.yahoo.com",
] as const;
const YAHOO_USER_AGENT = "Mozilla/5.0 (compatible; SwingTradingLog/1.0)";
const FETCH_TIMEOUT_MS = 10_000;

type PriceBar = {
  ts: number;
  close: number;
  high: number;
  open: number | null;
  low: number | null;
  volume: number | null;
  date: string;
};

export type SymbolReturnSnapshot = {
  symbol: string;
  lastPrice: number | null;
  changes: PeriodChanges;
  chart: ScreenerChartPoint[];
};

function periodReturnPercent(start: number, end: number): number | null {
  if (start <= 0 || end <= 0) return null;
  const pct = ((end - start) / start) * 100;
  if (!Number.isFinite(pct) || Math.abs(pct) > 9_999) return null;
  return Math.round(pct * 100) / 100;
}

function closeAtOrBefore(bars: PriceBar[], targetMs: number): number | null {
  let last: number | null = null;
  for (const bar of bars) {
    if (bar.ts <= targetMs) last = bar.close;
    else break;
  }
  return last;
}

function computeChanges(
  bars: PriceBar[],
  lastPrice: number,
  previousClose: number | null
): PeriodChanges {
  const changes = emptyPeriodChanges();
  if (bars.length === 0 || lastPrice <= 0) return changes;

  changes["1d"] =
    previousClose != null && previousClose > 0
      ? periodReturnPercent(previousClose, lastPrice)
      : null;

  const tradingOffsets: Partial<Record<string, number>> = {
    "1w": 5,
    "1m": 21,
    "3m": 63,
    "6m": 126,
    "1y": 252,
    "3y": 756,
  };

  for (const period of SCREENER_PERIODS) {
    if (period === "1d") continue;
    const offset = tradingOffsets[period];
    const start =
      offset != null && bars.length > offset
        ? bars[bars.length - 1 - offset]?.close ?? null
        : closeAtOrBefore(
            bars,
            subDays(
              new Date(bars[bars.length - 1]?.ts ?? Date.now()),
              SCREENER_PERIOD_LOOKBACK_DAYS[period]
            ).getTime()
          );
    changes[period] = start != null ? periodReturnPercent(start, lastPrice) : null;
  }

  return changes;
}

function finitePositive(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function mapBars(result: {
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      close?: Array<number | null>;
      high?: Array<number | null>;
      low?: Array<number | null>;
      volume?: Array<number | null>;
    }>;
  };
}): PriceBar[] {
  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  const opens = quote?.open ?? [];
  const closes = quote?.close ?? [];
  const highs = quote?.high ?? [];
  const lows = quote?.low ?? [];
  const volumes = quote?.volume ?? [];
  const bars: PriceBar[] = [];

  for (let index = 0; index < timestamps.length; index += 1) {
    const close = closes[index];
    const ts = timestamps[index];
    if (
      typeof close !== "number" ||
      !Number.isFinite(close) ||
      close <= 0 ||
      !Number.isFinite(ts)
    ) {
      continue;
    }
    const high = highs[index];
    bars.push({
      ts: ts * 1000,
      close,
      high:
        typeof high === "number" && Number.isFinite(high) && high > 0
          ? high
          : close,
      open: finitePositive(opens[index]),
      low: finitePositive(lows[index]),
      volume: finitePositive(volumes[index]),
      date: new Date(ts * 1000).toISOString().slice(0, 10),
    });
  }

  return bars.sort((a, b) => a.ts - b.ts);
}

const YAHOO_FETCH_SLOTS = 64;
let yahooFetchActive = 0;
const yahooFetchWaiters: Array<() => void> = [];

async function withYahooFetchSlot<T>(run: () => Promise<T>): Promise<T> {
  if (yahooFetchActive >= YAHOO_FETCH_SLOTS) {
    await new Promise<void>((resolve) => {
      yahooFetchWaiters.push(() => {
        yahooFetchActive += 1;
        resolve();
      });
    });
  } else {
    yahooFetchActive += 1;
  }

  try {
    return await run();
  } finally {
    yahooFetchActive -= 1;
    const resume = yahooFetchWaiters.shift();
    resume?.();
  }
}

type YahooChartPayload = {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          close?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
};

function chartHostForSymbol(symbol: string) {
  let hash = 0;
  for (let index = 0; index < symbol.length; index += 1) {
    hash = (hash + symbol.charCodeAt(index)) % YAHOO_CHART_HOSTS.length;
  }
  return YAHOO_CHART_HOSTS[hash] ?? YAHOO_CHART_HOSTS[0];
}

function chartUrl(
  symbol: string,
  host: string,
  interval = "1d",
  range = "5y"
) {
  const url = new URL(
    `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}`
  );
  url.searchParams.set("interval", interval);
  url.searchParams.set("range", range);
  url.searchParams.set("includePrePost", "false");
  url.searchParams.set("includeAdjustedClose", "false");
  url.searchParams.set("events", "div,split");
  return url.toString();
}

async function readChartPayload(
  symbol: string,
  host: string,
  interval = "1d",
  range = "5y"
): Promise<{ status: number; payload: YahooChartPayload | null }> {
  try {
    const res = await fetchWithTimeout(
      chartUrl(symbol, host, interval, range),
      {
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "User-Agent": YAHOO_USER_AGENT,
        },
      },
      FETCH_TIMEOUT_MS
    );
    if (!res.ok) return { status: res.status, payload: null };
    return {
      status: res.status,
      payload: (await res.json()) as YahooChartPayload,
    };
  } catch {
    return { status: 0, payload: null };
  }
}

export async function fetchYahooReturnSnapshot(
  symbol: string,
  options?: { fresh?: boolean; includeChart?: boolean }
): Promise<SymbolReturnSnapshot> {
  const empty: SymbolReturnSnapshot = {
    symbol,
    lastPrice: null,
    changes: emptyPeriodChanges(),
    chart: [],
  };
  if (!symbol) return empty;

  try {
    const primary = chartHostForSymbol(symbol);
    const fallback =
      primary === YAHOO_CHART_HOSTS[0]
        ? YAHOO_CHART_HOSTS[1]
        : YAHOO_CHART_HOSTS[0];
    let loaded = await withYahooFetchSlot(() =>
      readChartPayload(symbol, primary)
    );
    if (
      loaded.payload == null &&
      (loaded.status === 0 || loaded.status === 429 || loaded.status >= 500)
    ) {
      loaded = await withYahooFetchSlot(() =>
        readChartPayload(symbol, fallback)
      );
    }
    const payload = loaded.payload;
    if (!payload) return empty;

    const result = payload.chart?.result?.[0];
    if (!result) return empty;

    const bars = mapBars(result);
    const lastClose = bars[bars.length - 1]?.close ?? null;
    const lastPrice =
      typeof result.meta?.regularMarketPrice === "number" &&
      result.meta.regularMarketPrice > 0
        ? result.meta.regularMarketPrice
        : lastClose;

    const metaPrevious =
      (typeof result.meta?.chartPreviousClose === "number" &&
      result.meta.chartPreviousClose > 0
        ? result.meta.chartPreviousClose
        : null) ??
      (typeof result.meta?.previousClose === "number" &&
      result.meta.previousClose > 0
        ? result.meta.previousClose
        : null);
    const barPrevious = bars[bars.length - 2]?.close ?? null;
    const previousClose =
      metaPrevious != null &&
      lastPrice != null &&
      Math.abs(metaPrevious - lastPrice) / lastPrice > 0.25
        ? barPrevious
        : metaPrevious ?? barPrevious;

    if (lastPrice == null || lastPrice <= 0) return empty;

    const last = Math.round(lastPrice * 100) / 100;
    return {
      symbol,
      lastPrice: last,
      changes: computeChanges(bars, lastPrice, previousClose),
      chart:
        options?.includeChart === false
          ? []
          : bars.map((bar) => ({
              date: bar.date,
              close: Math.round(bar.close * 100) / 100,
              high: Math.round(bar.high * 100) / 100,
              ...(bar.open != null
                ? { open: Math.round(bar.open * 100) / 100 }
                : {}),
              ...(bar.low != null
                ? { low: Math.round(bar.low * 100) / 100 }
                : {}),
              ...(bar.volume != null
                ? { volume: Math.round(bar.volume) }
                : {}),
            })),
    };
  } catch {
    return empty;
  }
}

export type YahooOhlcBar = {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};

export type YahooHourlySnapshot = {
  lastPrice: number | null;
  bars: YahooOhlcBar[];
};

function snapshotFromChart(
  payload: YahooChartPayload | null
): YahooHourlySnapshot {
  const empty: YahooHourlySnapshot = { lastPrice: null, bars: [] };
  const result = payload?.chart?.result?.[0];
  if (!result) return empty;
  const bars = mapBars(result).flatMap((bar) => {
    if (bar.open == null || bar.low == null) return [];
    if (!(bar.open > 0) || !(bar.low > 0) || !(bar.high > 0) || !(bar.close > 0)) {
      return [];
    }
    return [
      {
        ts: bar.ts,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume,
      } satisfies YahooOhlcBar,
    ];
  });
  const lastClose = bars[bars.length - 1]?.close ?? null;
  const lastPrice =
    typeof result.meta?.regularMarketPrice === "number" &&
    result.meta.regularMarketPrice > 0
      ? result.meta.regularMarketPrice
      : lastClose;
  return { lastPrice, bars };
}

/**
 * 15-minute NSE bars for ~1 month — enough for ATR 20 + a 48-bar 1H sparkline
 * after session-hour rollup, without the 60-day chart payload.
 */
export async function fetchYahooHourlyBars(
  symbol: string
): Promise<YahooHourlySnapshot> {
  const empty: YahooHourlySnapshot = { lastPrice: null, bars: [] };
  if (!symbol) return empty;
  try {
    const primary = chartHostForSymbol(symbol);
    const fallback =
      primary === YAHOO_CHART_HOSTS[0]
        ? YAHOO_CHART_HOSTS[1]
        : YAHOO_CHART_HOSTS[0];
    let loaded = await withYahooFetchSlot(() =>
      readChartPayload(symbol, primary, "15m", "1mo")
    );
    if (loaded.payload == null) {
      loaded = await withYahooFetchSlot(() =>
        readChartPayload(symbol, fallback, "15m", "1mo")
      );
    }
    return snapshotFromChart(loaded.payload);
  } catch {
    return empty;
  }
}

export function yahooSymbolForNseTicker(ticker: string): string {
  return yahooSymbolForListingMarket(ticker, "IN_NSE");
}

export function subtractPeriodChanges(
  left: PeriodChanges,
  right: PeriodChanges
): PeriodChanges {
  const next = emptyPeriodChanges();
  for (const period of SCREENER_PERIODS) {
    const a = left[period];
    const b = right[period];
    next[period] =
      a != null && b != null ? Math.round((a - b) * 100) / 100 : null;
  }
  return next;
}

export function hasSparsePeriodHistory(changes: PeriodChanges): boolean {
  return SCREENER_PERIODS.filter((period) => period !== "1d").some(
    (period) => changes[period] == null
  );
}

export function mergeIndexAndBasketChanges(
  indexChanges: PeriodChanges,
  basketChanges: PeriodChanges
): PeriodChanges {
  const next = emptyPeriodChanges();
  for (const period of SCREENER_PERIODS) {
    next[period] = indexChanges[period] ?? basketChanges[period];
  }
  return next;
}

/** Prefer constituent basket when Yahoo index history is too thin to trust. */
export function preferBasketWhenIndexThin(
  indexChanges: PeriodChanges,
  basketChanges: PeriodChanges
): PeriodChanges {
  const next = emptyPeriodChanges();
  for (const period of SCREENER_PERIODS) {
    const basket = basketChanges[period];
    const index = indexChanges[period];
    next[period] = basket ?? index;
  }
  return next;
}

export function hasThinIndexHistory(snapshot: SymbolReturnSnapshot): boolean {
  return (
    snapshot.chart.length < 10 || hasSparsePeriodHistory(snapshot.changes)
  );
}

export function averagePeriodChanges(list: PeriodChanges[]): PeriodChanges {
  const next = emptyPeriodChanges();
  for (const period of SCREENER_PERIODS) {
    const values = list
      .map((changes) => changes[period])
      .filter((value): value is number => value != null && Number.isFinite(value));
    if (values.length === 0) continue;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    next[period] = Math.round(mean * 100) / 100;
  }
  return next;
}

