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
import {
  detectFoMomentum,
  type FoMomentumHit,
} from "@/lib/screener/fo-momentum";
import { findPrimarySectorLabel } from "@/lib/screener/indian-sectors";
import { getNseScreenerSessionDate } from "@/lib/screener/session";
import {
  readScreenerSnapshot,
  writeScreenerSnapshot,
} from "@/lib/screener/snapshot-store";
import { normalizeEquityTicker } from "@/lib/ticker-normalize";
import {
  loadYahooSnapshot,
  YAHOO_FETCH_CONCURRENCY,
} from "@/lib/screener/yahoo-store";

export const FO_MOMENTUM_CACHE_KEY = "fo-momentum:v1";

export type FoMomentumRow = FoMomentumHit & {
  ticker: string;
  name: string;
  sectorLabel: string | null;
};

export type FoMomentumPayload = {
  rows: FoMomentumRow[];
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

async function remember(payload: FoMomentumPayload) {
  const marketOpen = isListingMarketOpen("IN_NSE");
  setScreenerCache(FO_MOMENTUM_CACHE_KEY, payload, screenerCacheTtlMs(marketOpen));
  if (marketOpen) return;
  await writeScreenerSnapshot(
    FO_MOMENTUM_CACHE_KEY,
    getNseScreenerSessionDate(),
    payload
  );
}

export async function loadFoMomentumSetups(
  fresh = false,
  onProgress?: (progress: { loaded: number; total: number }) => void
): Promise<FoMomentumPayload> {
  const marketOpen = isListingMarketOpen("IN_NSE");
  if (!fresh) {
    const cached = getScreenerCache<FoMomentumPayload>(FO_MOMENTUM_CACHE_KEY);
    if (cached) return cached;
    if (!marketOpen) {
      const stored = await readScreenerSnapshot<FoMomentumPayload>(
        FO_MOMENTUM_CACHE_KEY
      );
      if (stored) {
        setScreenerCache(
          FO_MOMENTUM_CACHE_KEY,
          stored.payload,
          screenerCacheTtlMs(false)
        );
        return stored.payload;
      }
    }
  }

  const tickers = nseFoStockSymbols();
  const names = await stockNames();
  const total = tickers.length;
  let loaded = 0;
  const liveCharts = fresh || marketOpen;
  onProgress?.({ loaded, total });

  const rows = (
    await mapWithConcurrency(tickers, YAHOO_FETCH_CONCURRENCY, async (ticker) => {
      try {
        const symbol = yahooSymbolForListingMarket(ticker, "IN_NSE");
        const snapshot = await loadYahooSnapshot(symbol, liveCharts, {
          skipStore: true,
        });
        const hit = detectFoMomentum(snapshot.chart);
        if (!hit) return null;
        return {
          ticker,
          name: names.get(ticker) ?? ticker,
          sectorLabel: findPrimarySectorLabel(ticker),
          ...hit,
        } satisfies FoMomentumRow;
      } catch {
        return null;
      } finally {
        loaded += 1;
        onProgress?.({ loaded, total });
      }
    })
  )
    .flatMap((row) => (row ? [row] : []))
    .sort((left, right) => right.volumeMultiple - left.volumeMultiple);

  const payload: FoMomentumPayload = {
    rows,
    scanned: tickers.length,
    asOf: new Date().toISOString(),
  };
  await remember(payload);
  return payload;
}
