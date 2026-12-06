import { isListingMarketOpen } from "@/lib/listing-market-hours";
import { mapWithConcurrency } from "@/lib/map-with-concurrency";
import {
  getScreenerCache,
  SCREENER_EOD_CACHE_TTL_MS,
  screenerCacheTtlMs,
  setScreenerCache,
} from "@/lib/screener/cache";
import {
  getUniqueIndianStocks,
  type IndianSectorStock,
} from "@/lib/screener/indian-sectors";
import {
  readScreenerSnapshot,
  writeScreenerSnapshot,
} from "@/lib/screener/snapshot-store";
import { getNseScreenerSessionDate } from "@/lib/screener/session";
import {
  fetchYahooHourlyBars,
  fetchYahooReturnSnapshot,
  yahooSymbolForNseTicker,
  type SymbolReturnSnapshot,
  type YahooHourlySnapshot,
} from "@/lib/screener/yahoo-returns";

export const YAHOO_FETCH_CONCURRENCY = 48;

export type UniverseSnapshot = {
  stock: IndianSectorStock;
  snapshot: SymbolReturnSnapshot;
};

const inflight = new Map<string, Promise<SymbolReturnSnapshot>>();
const hourlyInflight = new Map<string, Promise<YahooHourlySnapshot>>();
let universeInflight: Promise<UniverseSnapshot[]> | null = null;
let universePending = false;

function persistTtlMs() {
  return isListingMarketOpen("IN_NSE")
    ? screenerCacheTtlMs(true)
    : SCREENER_EOD_CACHE_TTL_MS;
}

export async function loadYahooReturnsSnapshot(
  symbol: string,
  fresh = false
): Promise<SymbolReturnSnapshot> {
  const fullKey = `yahoo:${symbol}`;
  const cacheKey = `yahoo-returns:${symbol}`;
  if (!fresh) {
    const full = getScreenerCache<SymbolReturnSnapshot>(fullKey);
    if (full) return full;
    const cached = getScreenerCache<SymbolReturnSnapshot>(cacheKey);
    if (cached) return cached;

    const pending = inflight.get(cacheKey);
    if (pending) return pending;
  }

  const request = (async () => {
    const snapshot = await fetchYahooReturnSnapshot(symbol, {
      fresh,
      includeChart: false,
    });
    setScreenerCache(cacheKey, snapshot, persistTtlMs());
    return snapshot;
  })();

  inflight.set(cacheKey, request);
  try {
    return await request;
  } finally {
    if (inflight.get(cacheKey) === request) inflight.delete(cacheKey);
  }
}

export async function loadYahooHourlyBars(
  symbol: string,
  fresh = false
): Promise<YahooHourlySnapshot> {
  const cacheKey = `yahoo-hourly:${symbol}`;
  if (!fresh) {
    const cached = getScreenerCache<YahooHourlySnapshot>(cacheKey);
    if (cached) return cached;
    const pending = hourlyInflight.get(cacheKey);
    if (pending) return pending;
  }

  const request = (async () => {
    const snapshot = await fetchYahooHourlyBars(symbol);
    if (snapshot.bars.length > 0) {
      setScreenerCache(cacheKey, snapshot, persistTtlMs());
    }
    return snapshot;
  })();

  hourlyInflight.set(cacheKey, request);
  try {
    return await request;
  } finally {
    if (hourlyInflight.get(cacheKey) === request) hourlyInflight.delete(cacheKey);
  }
}

export async function loadYahooSnapshot(
  symbol: string,
  fresh = false,
  options?: { skipStore?: boolean }
): Promise<SymbolReturnSnapshot> {
  const cacheKey = `yahoo:${symbol}`;
  if (!fresh) {
    const cached = getScreenerCache<SymbolReturnSnapshot>(cacheKey);
    if (cached) return cached;
  }

  const pending = inflight.get(cacheKey);
  if (pending) return pending;

  const request = (async () => {
    if (!fresh && !options?.skipStore) {
      const stored = await readScreenerSnapshot<SymbolReturnSnapshot>(cacheKey);
      if (stored) {
        setScreenerCache(cacheKey, stored.payload, SCREENER_EOD_CACHE_TTL_MS);
        return stored.payload;
      }
    }

    const snapshot = await fetchYahooReturnSnapshot(symbol, {
      fresh,
      includeChart: true,
    });
    setScreenerCache(cacheKey, snapshot, persistTtlMs());
    return snapshot;
  })();

  inflight.set(cacheKey, request);
  try {
    return await request;
  } finally {
    if (inflight.get(cacheKey) === request) inflight.delete(cacheKey);
  }
}

export async function loadUniverseSnapshots(
  fresh = false,
  onProgress?: (progress: { loaded: number; total: number }) => void
): Promise<UniverseSnapshot[]> {
  if (universeInflight && (!fresh || universePending)) {
    return universeInflight;
  }

  const pending = (async () => {
    const universe = getUniqueIndianStocks();
    const total = universe.length;
    let loaded = 0;
    let lastProgressAt = 0;
    const emit = (force = false) => {
      const now = Date.now();
      if (!force && now - lastProgressAt < 200) return;
      lastProgressAt = now;
      onProgress?.({ loaded, total });
    };
    emit(true);

    return mapWithConcurrency(universe, YAHOO_FETCH_CONCURRENCY, async (stock) => {
      const row = {
        stock,
        snapshot: await loadYahooSnapshot(
          yahooSymbolForNseTicker(stock.ticker),
          fresh
        ),
      };
      loaded += 1;
      emit(loaded === total);
      return row;
    });
  })();

  universeInflight = pending;
  universePending = true;
  try {
    return await pending;
  } catch (error) {
    if (universeInflight === pending) universeInflight = null;
    throw error;
  } finally {
    if (universeInflight === pending) universePending = false;
  }
}

export async function persistComputedScreenerSnapshot<T>(
  snapshotKey: string,
  payload: T
) {
  setScreenerCache(snapshotKey, payload, SCREENER_EOD_CACHE_TTL_MS);
  if (isListingMarketOpen("IN_NSE")) return;
  await writeScreenerSnapshot(
    snapshotKey,
    getNseScreenerSessionDate(),
    payload
  );
}

export async function readComputedScreenerSnapshot<T>(
  snapshotKey: string
): Promise<T | null> {
  const cached = getScreenerCache<T>(snapshotKey);
  if (cached) return cached;

  const stored = await readScreenerSnapshot<T>(snapshotKey);
  if (!stored) return null;
  setScreenerCache(snapshotKey, stored.payload, SCREENER_EOD_CACHE_TTL_MS);
  return stored.payload;
}
