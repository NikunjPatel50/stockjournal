import { gunzipSync } from "node:zlib";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { optionLegMarkKey } from "@/lib/option-chain-marks";
import { normalizeEquityTicker } from "@/lib/ticker-normalize";

const INSTRUMENTS_URL =
  "https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz";
const CHAIN_URL =
  "https://service.upstox.com/option-analytics-tool/open/v1/strategy-chains";

const INSTRUMENTS_TTL_MS = 12 * 60 * 60 * 1000;
const CHAIN_TTL_MS = 500;

type ChainLeg = {
  instrumentKey?: string;
  marketData?: { ltp?: number; cp?: number };
};

type ChainResponse = {
  success?: boolean;
  data?: {
    strategyChainData?: {
      strikeMap?: Record<
        string,
        { callOptionData?: ChainLeg; putOptionData?: ChainLeg }
      >;
    };
    optionChainExtendedData?: {
      assetLtpc?: { ltp?: number; cp?: number };
    };
  };
};

type InstrumentIndex = {
  keys: Map<string, string>;
  expiries: Map<string, string[]>;
};

let instrumentIndex: InstrumentIndex | null = null;
let instrumentIndexLoadedAt = 0;
let instrumentIndexPromise: Promise<InstrumentIndex> | null = null;

const chainCache = new Map<string, { at: number; body: ChainResponse | null }>();

/** Match an exact listed strike, or the nearest one within half a typical 50-pt step. */
const MAX_STRIKE_SNAP = 25;

function strikeRowNear(
  strikeMap: Record<string, { callOptionData?: ChainLeg; putOptionData?: ChainLeg }>,
  strike: number
) {
  let exact: { callOptionData?: ChainLeg; putOptionData?: ChainLeg } | undefined;
  let nearest: { callOptionData?: ChainLeg; putOptionData?: ChainLeg } | undefined;
  let nearestDist = Infinity;
  for (const [key, row] of Object.entries(strikeMap)) {
    const listed = Number(key);
    if (!Number.isFinite(listed)) continue;
    const dist = Math.abs(listed - strike);
    if (dist < 0.001) exact = row;
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = row;
    }
  }
  if (exact) return exact;
  if (nearest && nearestDist <= MAX_STRIKE_SNAP) return nearest;
  return undefined;
}

function premiumOf(leg: ChainLeg | undefined): {
  ltp: number | null;
  close: number | null;
} {
  const close = leg?.marketData?.cp;
  const previousClose = close != null && close > 0 ? close : null;
  const ltp = leg?.marketData?.ltp;
  if (ltp != null && ltp > 0) return { ltp, close: previousClose };
  // Do not treat prior close as live LTP — that freezes P&L while spot moves.
  return { ltp: null, close: previousClose };
}

type InstrumentRow = {
  underlying_symbol?: string;
  asset_key?: string;
  expiry?: number;
};

function expiryIsoFromMs(ms: number): string | null {
  if (!(ms > 0)) return null;
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
  return /^\d{4}-\d{2}-\d{2}$/.test(formatted) ? formatted : null;
}

/** Map a saved expiry onto the nearest listed NSE F&O expiry for that underlying. */
export function snapListedExpiry(listed: string[], requested: string): string {
  const iso = requested.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || listed.length === 0) return iso || requested;
  if (listed.includes(iso)) return iso;
  const want = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(want)) return iso;
  const onOrAfter = listed.find((candidate) => {
    const time = Date.parse(`${candidate}T00:00:00Z`);
    return !Number.isNaN(time) && time >= want;
  });
  if (onOrAfter) return onOrAfter;
  return listed[listed.length - 1] ?? iso;
}

async function loadInstrumentIndex(): Promise<InstrumentIndex> {
  if (instrumentIndex && Date.now() - instrumentIndexLoadedAt < INSTRUMENTS_TTL_MS) {
    return instrumentIndex;
  }
  if (instrumentIndexPromise) return instrumentIndexPromise;

  instrumentIndexPromise = (async () => {
    const response = await fetchWithTimeout(
      INSTRUMENTS_URL,
      { headers: { Accept: "application/gzip" } },
      20_000
    );
    if (!response.ok) throw new Error(`Instruments ${response.status}`);
    const rows = JSON.parse(
      gunzipSync(Buffer.from(await response.arrayBuffer())).toString()
    ) as InstrumentRow[];
    const keys = new Map<string, string>();
    const expirySet = new Map<string, Set<string>>();
    for (const row of rows) {
      const symbol = row.underlying_symbol
        ? normalizeEquityTicker(row.underlying_symbol)
        : "";
      if (!symbol || !row.asset_key) continue;
      if (!keys.has(symbol)) keys.set(symbol, row.asset_key);
      const expiry = expiryIsoFromMs(row.expiry ?? 0);
      if (!expiry) continue;
      const set = expirySet.get(symbol) ?? new Set<string>();
      set.add(expiry);
      expirySet.set(symbol, set);
    }
    const expiries = new Map<string, string[]>();
    for (const [symbol, set] of expirySet) {
      expiries.set(symbol, [...set].sort());
    }
    instrumentIndex = { keys, expiries };
    instrumentIndexLoadedAt = Date.now();
    return instrumentIndex;
  })().finally(() => {
    instrumentIndexPromise = null;
  });

  return instrumentIndexPromise;
}

async function loadUnderlyingKeys(): Promise<Map<string, string>> {
  const index = await loadInstrumentIndex();
  return index.keys;
}

function upstoxExpiry(iso: string) {
  const stamp = iso.slice(0, 10);
  const [year, month, day] = stamp.split("-");
  if (!year || !month || !day) return null;
  return `${day}-${month}-${year}`;
}

async function fetchChain(assetKey: string, expiry: string) {
  const cacheKey = `${assetKey}|${expiry}`;
  const cached = chainCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CHAIN_TTL_MS) return cached.body;

  const url = new URL(CHAIN_URL);
  url.searchParams.set("assetKey", assetKey);
  url.searchParams.set("strategyChainType", "PC_CHAIN");
  url.searchParams.set("expiry", expiry);
  const response = await fetchWithTimeout(
    url,
    { headers: { Accept: "application/json" }, cache: "no-store" },
    8_000
  );
  const body = response.ok ? ((await response.json()) as ChainResponse) : null;
  chainCache.set(cacheKey, { at: Date.now(), body });
  return body;
}

export type OptionChainQuery = {
  symbol: string;
  expiry: string;
  strike: number;
  optionType: "Call" | "Put";
};

export type OptionChainQuote = OptionChainQuery & {
  ltp: number;
  /** Previous session close, when the chain provides it. */
  close: number | null;
};

export type OptionChainSnapshot = {
  quotes: OptionChainQuote[];
  /** Underlying last price from the same chain snapshot as `quotes`. */
  underlyings: { symbol: string; ltp: number; close: number | null }[];
};

/** Exchange last price for NSE F&O legs. Missing quotes are omitted. */
export async function fetchNseOptionQuotes(
  queries: OptionChainQuery[]
): Promise<OptionChainSnapshot> {
  if (queries.length === 0) return { quotes: [], underlyings: [] };
  const index = await loadInstrumentIndex();
  const groups = new Map<string, OptionChainQuery[]>();
  for (const query of queries) {
    const symbol = normalizeEquityTicker(query.symbol);
    const requested = query.expiry.slice(0, 10);
    const listed = snapListedExpiry(index.expiries.get(symbol) ?? [], requested);
    const expiry = upstoxExpiry(listed);
    if (!symbol || !expiry || !(query.strike > 0)) continue;
    const assetKey = index.keys.get(symbol);
    if (!assetKey) continue;
    const groupKey = `${assetKey}\n${expiry}`;
    const list = groups.get(groupKey) ?? [];
    list.push({ ...query, symbol });
    groups.set(groupKey, list);
  }

  const quotes: OptionChainQuote[] = [];
  const underlyings: { symbol: string; ltp: number; close: number | null }[] = [];
  const seenUnderlying = new Set<string>();
  await Promise.all(
    [...groups.entries()].map(async ([groupKey, legs]) => {
      const splitAt = groupKey.indexOf("\n");
      const assetKey = groupKey.slice(0, splitAt);
      const expiry = groupKey.slice(splitAt + 1);
      const chain = await fetchChain(assetKey, expiry);
      const asset = chain?.data?.optionChainExtendedData?.assetLtpc;
      const spot = asset?.ltp;
      const symbol = legs[0]?.symbol;
      if (symbol && spot != null && spot > 0 && !seenUnderlying.has(symbol)) {
        seenUnderlying.add(symbol);
        const close = asset?.cp;
        underlyings.push({
          symbol,
          ltp: spot,
          close: close != null && close > 0 ? close : null,
        });
      }
      const strikeMap = chain?.data?.strategyChainData?.strikeMap;
      if (!strikeMap) return;
      for (const leg of legs) {
        const row = strikeRowNear(strikeMap, leg.strike);
        const prices = premiumOf(
          leg.optionType === "Call" ? row?.callOptionData : row?.putOptionData
        );
        if (prices.ltp == null) continue;
        quotes.push({ ...leg, ltp: prices.ltp, close: prices.close });
      }
    })
  );
  return { quotes, underlyings };
}

export type OptionDailyClose = { date: string; close: number };

export type OptionDailyCloseSeries = OptionChainQuery & {
  closes: OptionDailyClose[];
};

const CANDLE_TTL_MS = 15 * 60 * 1000;
const candleCache = new Map<string, { at: number; closes: OptionDailyClose[] }>();

function candleDate(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 10) return null;
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

async function fetchDailyCloses(
  instrumentKey: string,
  fromYmd: string,
  toYmd: string
): Promise<OptionDailyClose[]> {
  const cacheKey = `${instrumentKey}|${fromYmd}|${toYmd}`;
  const cached = candleCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CANDLE_TTL_MS) return cached.closes;

  const url = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(instrumentKey)}/day/${toYmd}/${fromYmd}`;
  const response = await fetchWithTimeout(
    url,
    { headers: { Accept: "application/json" }, cache: "no-store" },
    12_000
  );
  if (!response.ok) return [];
  const body = (await response.json()) as {
    data?: { candles?: unknown[] };
  };
  const closes: OptionDailyClose[] = [];
  for (const candle of body.data?.candles ?? []) {
    if (!Array.isArray(candle)) continue;
    const date = candleDate(candle[0]);
    const close = Number(candle[4]);
    if (!date || !(close > 0)) continue;
    closes.push({ date, close });
  }
  closes.sort((a, b) => a.date.localeCompare(b.date));
  candleCache.set(cacheKey, { at: Date.now(), closes });
  return closes;
}

async function mapPool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await fn(items[index]);
    }
  }
  const workers = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return out;
}

/** Daily settlement closes for NSE option legs. Today may be absent until the next session. */
export async function fetchNseOptionDailyCloses(
  queries: OptionChainQuery[],
  fromYmd: string,
  toYmd: string
): Promise<OptionDailyCloseSeries[]> {
  const index = await loadInstrumentIndex();

  const unique = new Map<string, OptionChainQuery>();
  for (const query of queries) {
    const symbol = normalizeEquityTicker(query.symbol);
    const expiry = query.expiry.slice(0, 10);
    if (!symbol || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !(query.strike > 0)) continue;
    const key = optionLegMarkKey(symbol, expiry, query.strike, query.optionType);
    if (!unique.has(key)) unique.set(key, { ...query, symbol, expiry });
  }

  return mapPool([...unique.entries()], 4, async ([, query]) => {
    const assetKey = index.keys.get(query.symbol);
    const listed = snapListedExpiry(
      index.expiries.get(query.symbol) ?? [],
      query.expiry
    );
    const expiry = upstoxExpiry(listed);
    if (!assetKey || !expiry) return { ...query, closes: [] };
    try {
      const chain = await fetchChain(assetKey, expiry);
      const strikeMap = chain?.data?.strategyChainData?.strikeMap;
      const row = strikeMap
        ? Object.entries(strikeMap).find(
            ([strike]) => Math.abs(Number(strike) - query.strike) < 0.001
          )?.[1]
        : undefined;
      const leg =
        query.optionType === "Call" ? row?.callOptionData : row?.putOptionData;
      const instrumentKey = leg?.instrumentKey;
      if (!instrumentKey) return { ...query, closes: [] };
      const closes = await fetchDailyCloses(instrumentKey, fromYmd, toYmd);
      return { ...query, closes };
    } catch {
      return { ...query, closes: [] };
    }
  });
}
