import { normalizeEquityTicker } from "@/lib/ticker-normalize";

export type OptionMarkType = "Call" | "Put";

const marks = new Map<string, number>();
const closeMarks = new Map<string, number>();
const underlyingMarks = new Map<string, number>();
const underlyingCloses = new Map<string, number>();
/** When each leg mark was last confirmed by a chain pull. */
const markFetchedAt = new Map<string, number>();
const listeners = new Set<() => void>();
let revision = 0;

/** During the live session, marks older than this are ignored for P&L. */
export const OPTION_LEG_MARK_STALE_MS = 90_000;

export function optionLegMarkKey(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType
) {
  const strikeKey = String(Math.round(strike * 100) / 100);
  return `${normalizeEquityTicker(symbol)}|${expiry}|${strikeKey}|${optionType}`;
}

export function optionLegMarkAgeMs(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType,
  now = Date.now()
): number | null {
  const fetchedAt = markFetchedAt.get(
    optionLegMarkKey(symbol, expiry, strike, optionType)
  );
  if (fetchedAt == null) return null;
  return now - fetchedAt;
}

export function isOptionLegMarkFresh(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType,
  maxAgeMs = OPTION_LEG_MARK_STALE_MS,
  now = Date.now()
): boolean {
  if (!(maxAgeMs > 0)) return true;
  const age = optionLegMarkAgeMs(symbol, expiry, strike, optionType, now);
  return age != null && age <= maxAgeMs;
}

export function getOptionLegLtp(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType
): number | null {
  const price = marks.get(optionLegMarkKey(symbol, expiry, strike, optionType));
  return price != null && price > 0 ? price : null;
}

/** LTP only when the chain pull that set it is still fresh (live session safety). */
export function getFreshOptionLegLtp(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType,
  maxAgeMs = OPTION_LEG_MARK_STALE_MS,
  now = Date.now()
): number | null {
  if (!isOptionLegMarkFresh(symbol, expiry, strike, optionType, maxAgeMs, now)) {
    return null;
  }
  return getOptionLegLtp(symbol, expiry, strike, optionType);
}

export function getOptionLegClose(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: OptionMarkType
): number | null {
  const price = closeMarks.get(
    optionLegMarkKey(symbol, expiry, strike, optionType)
  );
  return price != null && price > 0 ? price : null;
}

export function getOptionUnderlyingLtp(symbol: string): number | null {
  const price = underlyingMarks.get(normalizeEquityTicker(symbol));
  return price != null && price > 0 ? price : null;
}

export function getOptionUnderlyingClose(symbol: string): number | null {
  const price = underlyingCloses.get(normalizeEquityTicker(symbol));
  return price != null && price > 0 ? price : null;
}

/** Exchange underlying print when the option chain has one, otherwise the equity quote. */
export function listedUnderlyingSpot(
  symbol: string,
  quotePrice: number | null | undefined
): number | null {
  const chain = getOptionUnderlyingLtp(symbol);
  if (chain != null) return chain;
  return quotePrice != null && quotePrice > 0 ? quotePrice : null;
}

/** Session move of the exchange underlying, from the chain's previous close. */
export function listedUnderlyingChangePercent(symbol: string): number | null {
  const ltp = getOptionUnderlyingLtp(symbol);
  const close = getOptionUnderlyingClose(symbol);
  if (ltp == null || close == null) return null;
  return ((ltp - close) / close) * 100;
}

export function optionMarksRevision() {
  return revision;
}

export function subscribeOptionMarks(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish() {
  revision += 1;
  for (const listener of listeners) listener();
}

export function setOptionLegMarks(
  updates: {
    symbol: string;
    expiry: string;
    strike: number;
    optionType: OptionMarkType;
    ltp: number;
    close?: number | null;
  }[],
  underlyings: { symbol: string; ltp: number; close?: number | null }[] = []
) {
  const fetchedAt = Date.now();
  let changed = false;
  let touched = false;
  for (const update of updates) {
    if (!(update.ltp > 0)) continue;
    const key = optionLegMarkKey(
      update.symbol,
      update.expiry,
      update.strike,
      update.optionType
    );
    markFetchedAt.set(key, fetchedAt);
    touched = true;
    if (marks.get(key) !== update.ltp) {
      marks.set(key, update.ltp);
      changed = true;
    }
    if (update.close != null && update.close > 0 && closeMarks.get(key) !== update.close) {
      closeMarks.set(key, update.close);
      changed = true;
    }
  }
  for (const underlying of underlyings) {
    if (!(underlying.ltp > 0)) continue;
    const symbol = normalizeEquityTicker(underlying.symbol);
    if (underlyingMarks.get(symbol) !== underlying.ltp) {
      underlyingMarks.set(symbol, underlying.ltp);
      changed = true;
    }
    if (
      underlying.close != null &&
      underlying.close > 0 &&
      underlyingCloses.get(symbol) !== underlying.close
    ) {
      underlyingCloses.set(symbol, underlying.close);
      changed = true;
    }
  }
  if (!changed && !touched) return;
  publish();
}

/** Re-render P&L when cached leg marks expire without a price tick. */
export function bumpOptionMarksRevision() {
  publish();
}
