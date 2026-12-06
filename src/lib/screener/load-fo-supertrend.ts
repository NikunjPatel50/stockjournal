import { yahooSymbolForListingMarket } from "@/lib/equity-listing-markets";
import { mapWithConcurrency } from "@/lib/map-with-concurrency";
import { isListingMarketOpen } from "@/lib/listing-market-hours";
import { nseFoStockSymbols } from "@/lib/nse-fo-lot-size";
import { getNseSymbolDirectoryForSearch } from "@/lib/nse-symbol-directory";
import {
  getScreenerCache,
  screenerCacheTtlMs,
  setScreenerCache,
} from "@/lib/screener/cache";
import { findPrimarySectorLabel } from "@/lib/screener/indian-sectors";
import { getNseScreenerSessionDate } from "@/lib/screener/session";
import {
  readScreenerSnapshot,
  writeScreenerSnapshot,
} from "@/lib/screener/snapshot-store";
import { closedNseHourBars } from "@/lib/screener/nse-hour-bars";
import {
  detectSupertrendFlip,
  type SupertrendDirection,
  type SupertrendPoint,
} from "@/lib/screener/supertrend";
import { normalizeEquityTicker } from "@/lib/ticker-normalize";
import { loadYahooHourlyBars } from "@/lib/screener/yahoo-store";

export const FO_SUPERTREND_CACHE_KEY = "fo-supertrend:v6";
const FO_HOURLY_FETCH_CONCURRENCY = 64;

export type FoSupertrendRow = {
  ticker: string;
  name: string;
  sectorLabel: string | null;
  price: number;
  changePercent: number | null;
  direction: SupertrendDirection;
  supertrend: number;
  flippedAt: string;
  sparkline: SupertrendPoint[];
};

export type FoSupertrendPayload = {
  rows: FoSupertrendRow[];
  scanned: number;
  asOf: string;
};

async function stockNames(): Promise<Map<string, string>> {
  try {
    const directory = await getNseSymbolDirectoryForSearch();
    return new Map(
      directory.map((symbol) => [
        normalizeEquityTicker(symbol.code),
        symbol.name,
      ])
    );
  } catch {
    return new Map();
  }
}

async function remember(payload: FoSupertrendPayload) {
  const marketOpen = isListingMarketOpen("IN_NSE");
  setScreenerCache(
    FO_SUPERTREND_CACHE_KEY,
    payload,
    screenerCacheTtlMs(marketOpen)
  );
  if (marketOpen) return;
  await writeScreenerSnapshot(
    FO_SUPERTREND_CACHE_KEY,
    getNseScreenerSessionDate(),
    payload
  );
}

export async function loadFoSupertrendFlips(
  fresh = false,
  onProgress?: (progress: { loaded: number; total: number }) => void
): Promise<FoSupertrendPayload> {
  const marketOpen = isListingMarketOpen("IN_NSE");
  if (!fresh) {
    const cached = getScreenerCache<FoSupertrendPayload>(FO_SUPERTREND_CACHE_KEY);
    if (cached) return cached;
    if (!marketOpen) {
      const stored = await readScreenerSnapshot<FoSupertrendPayload>(
        FO_SUPERTREND_CACHE_KEY
      );
      if (stored) {
        setScreenerCache(
          FO_SUPERTREND_CACHE_KEY,
          stored.payload,
          screenerCacheTtlMs(false)
        );
        return stored.payload;
      }
    }
  }

  const tickers = nseFoStockSymbols();
  const namesPromise = stockNames();
  const total = tickers.length;
  let loaded = 0;
  onProgress?.({ loaded, total });

  const scanned = await mapWithConcurrency(
    tickers,
    FO_HOURLY_FETCH_CONCURRENCY,
    async (ticker) => {
      try {
        const symbol = yahooSymbolForListingMarket(ticker, "IN_NSE");
        const snapshot = await loadYahooHourlyBars(symbol, fresh);
        const hours = closedNseHourBars(snapshot.bars);
        const hit = detectSupertrendFlip(hours);
        if (!hit) return null;
        const price = snapshot.lastPrice ?? hit.close;
        const prior = hours[hours.length - 2]?.close ?? null;
        const changePercent =
          prior != null && prior > 0
            ? Math.round(((price - prior) / prior) * 10000) / 100
            : null;
        return {
          ticker,
          name: ticker,
          sectorLabel: findPrimarySectorLabel(ticker),
          price,
          changePercent,
          direction: hit.direction,
          supertrend: hit.supertrend,
          flippedAt: new Date(hit.flippedAt).toISOString(),
          sparkline: hit.sparkline,
        } satisfies FoSupertrendRow;
      } catch {
        return null;
      } finally {
        loaded += 1;
        onProgress?.({ loaded, total });
      }
    }
  );

  const names = await namesPromise;
  const rows = scanned
    .flatMap((row) => {
      if (!row) return [];
      return [{ ...row, name: names.get(row.ticker) ?? row.ticker }];
    })
    .sort((left, right) => right.flippedAt.localeCompare(left.flippedAt));

  const payload: FoSupertrendPayload = {
    rows,
    scanned: tickers.length,
    asOf: new Date().toISOString(),
  };
  await remember(payload);
  return payload;
}
