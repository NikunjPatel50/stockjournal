"use client";

import { useEffect, useSyncExternalStore } from "react";
import { normalizeListingMarket } from "@/lib/equity-listing-markets";
import { isListingMarketOpen } from "@/lib/listing-market-hours";
import type { OptionsPositionView } from "@/lib/options-journal";
import { optionsExitMarksIncomplete } from "@/lib/options-spread-mark";
import {
  bumpOptionMarksRevision,
  OPTION_LEG_MARK_STALE_MS,
  optionMarksRevision,
  setOptionLegMarks,
  subscribeOptionMarks,
  type OptionMarkType,
} from "@/lib/option-chain-marks";
import { isLandingFixtureActive } from "@/lib/landing-fixture-trades";
import { normalizeEquityTicker } from "@/lib/ticker-normalize";

/** While the session is open, refresh marks on the desk interval, not in a tight loop. */
const OPEN_GAP_MS = 15_000;
const CLOSED_POLL_MS = 60_000;

function openLegQueries(positions: OptionsPositionView[]) {
  const queries: {
    symbol: string;
    expiry: string;
    strike: number;
    optionType: OptionMarkType;
  }[] = [];
  for (const position of positions) {
    if (position.status !== "Open" && !optionsExitMarksIncomplete(position.source)) {
      continue;
    }
    const market = normalizeListingMarket(
      position.source.listingMarket ?? "IN_NSE"
    );
    if (market !== "IN_NSE" && market !== "IN_BSE") continue;
    const symbol = normalizeEquityTicker(position.underlying);
    if (!symbol) continue;
    for (const leg of position.legs) {
      if (leg.type !== "Call" && leg.type !== "Put") continue;
      if (!leg.expiry || !(leg.strike != null && leg.strike > 0)) continue;
      queries.push({
        symbol,
        expiry: leg.expiry,
        strike: leg.strike,
        optionType: leg.type,
      });
    }
  }
  return queries;
}

export function useOptionMarksRevision() {
  return useSyncExternalStore(
    subscribeOptionMarks,
    optionMarksRevision,
    optionMarksRevision
  );
}

/** Load exchange last prices for open NSE option legs. */
export function useOptionChainMarks(positions: OptionsPositionView[]) {
  const revision = useOptionMarksRevision();
  const signature = openLegQueries(positions)
    .map((query) => `${query.symbol}|${query.expiry}|${query.strike}|${query.optionType}`)
    .sort()
    .join("\n");

  useEffect(() => {
    if (!signature || isLandingFixtureActive()) return;
    const queries = signature.split("\n").map((row) => {
      const [symbol, expiry, strike, optionType] = row.split("|");
      return {
        symbol,
        expiry,
        strike: Number(strike),
        optionType: optionType as OptionMarkType,
      };
    });
    const bySymbol = new Map<string, typeof queries>();
    for (const query of queries) {
      const list = bySymbol.get(query.symbol) ?? [];
      list.push(query);
      bySymbol.set(query.symbol, list);
    }

    let cancelled = false;
    const timers = new Set<number>();
    const refreshers: (() => void)[] = [];

    const schedule = (run: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        run();
      }, delay);
      timers.add(timer);
      return timer;
    };

    const watch = (group: typeof queries) => {
      let running = false;
      let pending: number | null = null;

      const load = async () => {
        if (cancelled || running) return;
        if (pending != null) {
          window.clearTimeout(pending);
          timers.delete(pending);
          pending = null;
        }
        running = true;
        const started = Date.now();
        const marketOpen = isListingMarketOpen("IN_NSE");
        try {
          const response = await fetch("/api/option-chain", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ queries: group }),
            signal: AbortSignal.timeout(12_000),
          });
          if (response.ok && !cancelled) {
            const payload = (await response.json()) as {
              quotes?: {
                symbol: string;
                expiry: string;
                strike: number;
                optionType: OptionMarkType;
                ltp: number;
                close?: number | null;
              }[];
              underlyings?: { symbol: string; ltp: number; close?: number | null }[];
            };
            if (!cancelled && payload.quotes?.length) {
              setOptionLegMarks(payload.quotes, payload.underlyings ?? []);
            }
          }
        } catch {
          // Keep the last mark until the next pull.
        } finally {
          running = false;
        }
        if (cancelled) return;
        const minGap = marketOpen ? OPEN_GAP_MS : CLOSED_POLL_MS;
        const wait = Math.max(0, minGap - (Date.now() - started));
        pending = schedule(() => {
          pending = null;
          void load();
        }, wait);
      };

      refreshers.push(() => void load());
      void load();
    };

    for (const group of bySymbol.values()) watch(group);

    const onVisibility = () => {
      if (document.visibilityState !== "visible" || cancelled) return;
      for (const refresh of refreshers) refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const staleHeartbeat = window.setInterval(() => {
      if (cancelled || !isListingMarketOpen("IN_NSE")) return;
      for (const refresh of refreshers) refresh();
      bumpOptionMarksRevision();
    }, Math.max(30_000, OPTION_LEG_MARK_STALE_MS / 2));

    return () => {
      cancelled = true;
      window.clearInterval(staleHeartbeat);
      for (const timer of timers) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [signature]);

  return revision;
}
