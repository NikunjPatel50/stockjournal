"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatedCurrency, AnimatedPercent } from "@/components/ui/animated-number";
import { useOptionMarksRevision } from "@/hooks/use-option-chain-marks";
import { listedUnderlyingSpot } from "@/lib/option-chain-marks";
import { useMarketQuotes } from "@/hooks/use-market-quotes";
import type { OptionsPositionView } from "@/lib/options-journal";
import {
  optionsDailyBookProfit,
  optionsExitMarksIncomplete,
  optionsMaxLossAmount,
  optionsMaxProfitAmount,
  optionsPositionProfit,
  optionsPositionRoi,
  optionsProfitOnMarginPct,
  optionsTradeMargin,
} from "@/lib/options-spread-mark";
import { useOptionsDeskSettings } from "@/hooks/use-desk-settings";
import type { CurrencyCode } from "@/lib/settings";
import { cn, NUMERIC_DISPLAY_CLASS } from "@/lib/utils";

function toneClass(value: number) {
  if (value > 0) return "text-emerald-600 dark:text-emerald-400";
  if (value < 0) return "text-rose-600 dark:text-rose-400";
  return "text-foreground";
}

/** Today's options P&L. Resets when the market opens and holds after the close. */
export function useOptionsDailyProfit(positions: OptionsPositionView[]) {
  const optionMarksRevision = useOptionMarksRevision();
  const [now, setNow] = useState(() => new Date());

  const { chainRefreshSec } = useOptionsDeskSettings();
  const tickMs = Math.min(120, Math.max(5, chainRefreshSec)) * 1000;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), tickMs);
    return () => window.clearInterval(timer);
  }, [tickMs]);

  return useMemo(() => {
    void optionMarksRevision;
    return optionsDailyBookProfit(positions, now);
  }, [now, optionMarksRevision, positions]);
}

export function BookProfit({
  positions,
  currency,
}: {
  positions: OptionsPositionView[];
  currency: CurrencyCode;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();

  const total = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    return positions.reduce((sum, position) => {
      const trade = position.source;
      const quote = getQuote(trade);
      const spot =
        position.status === "Open"
          ? listedUnderlyingSpot(trade.ticker, quote?.price)
          : null;
      const pnl = optionsPositionProfit(trade, spot);
      return sum + (pnl ?? 0);
    }, 0);
  }, [positions, getQuote, quoteRevision, optionMarksRevision]);

  return (
    <span className={cn(NUMERIC_DISPLAY_CLASS, toneClass(total))}>
      <AnimatedCurrency roll={false} value={total} currency={currency} />
    </span>
  );
}

/** Winning and losing sides of the same book as `BookProfit`. */
export function useOptionsBookSides(positions: OptionsPositionView[]) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();

  return useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    let profit = 0;
    let loss = 0;
    let liveProfit = 0;
    let liveLoss = 0;
    let net = 0;
    for (const position of positions) {
      const trade = position.source;
      const quote = getQuote(trade);
      const spot = position.status === "Open"
        ? listedUnderlyingSpot(trade.ticker, quote?.price)
        : null;
      const pnl = optionsPositionProfit(trade, spot);
      if (pnl == null) continue;
      net += pnl;
      if (pnl > 0) {
        if (position.status === "Open") liveProfit += pnl;
        else profit += pnl;
      } else if (pnl < 0) {
        if (position.status === "Open") liveLoss += pnl;
        else loss += pnl;
      }
    }
    return { profit, loss, liveProfit, liveLoss, net };
  }, [positions, getQuote, quoteRevision, optionMarksRevision]);
}

export function PositionProfit({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const trade = position.source;

  const profit = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    return optionsPositionProfit(trade, liveSpot(position, quote?.price));
  }, [position.status, trade, getQuote, quoteRevision, optionMarksRevision]);

  const marginPct = useMemo(() => {
    if (profit == null) return null;
    return optionsProfitOnMarginPct(profit, optionsTradeMargin(trade));
  }, [profit, trade]);

  if (profit == null) {
    return (
      <span className="mx-auto inline-block h-4 w-16 animate-pulse rounded bg-muted" />
    );
  }

  return (
    <div
      className={cn(
        "mx-auto flex max-w-full flex-col items-center gap-0.5 leading-tight",
        NUMERIC_DISPLAY_CLASS
      )}
    >
      <span className={cn("options-money whitespace-nowrap font-medium", toneClass(profit))}>
        <AnimatedCurrency roll={false} className="options-money" value={profit} currency={currency} />
      </span>
      {marginPct != null ? (
        <span
          className={cn(
            "whitespace-nowrap text-[11px] font-medium tabular-nums",
            toneClass(marginPct)
          )}
          title="P&L as a percent of this trade's margin"
        >
          (<AnimatedPercent value={marginPct} decimals={1} roll={false} />)
        </span>
      ) : null}
    </div>
  );
}

function liveSpot(
  position: OptionsPositionView,
  quotePrice: number | null | undefined
) {
  if (
    position.status !== "Open" &&
    !optionsExitMarksIncomplete(position.source)
  ) {
    return null;
  }
  return listedUnderlyingSpot(position.source.ticker, quotePrice);
}

export function PositionMaxProfit({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const trade = position.source;

  const maxProfit = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    return optionsMaxProfitAmount(trade, liveSpot(position, quote?.price));
  }, [position, trade, getQuote, quoteRevision, optionMarksRevision]);

  if (maxProfit == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className={cn("options-money", NUMERIC_DISPLAY_CLASS, toneClass(maxProfit))}>
      <AnimatedCurrency roll={false} className="options-money" value={maxProfit} currency={currency} />
    </span>
  );
}

export function PositionMaxLoss({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const trade = position.source;

  const maxLoss = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    return optionsMaxLossAmount(trade, liveSpot(position, quote?.price));
  }, [position, trade, getQuote, quoteRevision, optionMarksRevision]);

  if (maxLoss == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  const signed = -Math.abs(maxLoss);
  return (
    <span className={cn("options-money", NUMERIC_DISPLAY_CLASS, toneClass(signed))}>
      <AnimatedCurrency roll={false} className="options-money" value={signed} currency={currency} />
    </span>
  );
}

function verdictFor(
  profit: number | null,
  maxProfit: number | null,
  profitTakePct: number
) {
  if (profit == null || maxProfit == null || maxProfit <= 0) return null;
  if (profit > maxProfit * 1.02) return "hold";
  const fraction = Math.min(100, Math.max(1, profitTakePct)) / 100;
  if (profit > 0) {
    return profit >= maxProfit * fraction && profit <= maxProfit
      ? "exit-profit"
      : "hold";
  }
  if (profit < 0 && -profit > maxProfit) return "exit-loss";
  return "hold";
}

export function PositionVerdict({ position }: { position: OptionsPositionView }) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const { verdictProfitPct } = useOptionsDeskSettings();
  const trade = position.source;

  const verdict = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    const spot = liveSpot(position, quote?.price);
    return verdictFor(
      optionsPositionProfit(trade, spot),
      optionsMaxProfitAmount(trade, spot),
      verdictProfitPct
    );
  }, [
    position,
    trade,
    getQuote,
    quoteRevision,
    optionMarksRevision,
    verdictProfitPct,
  ]);

  if (verdict == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  if (verdict === "hold") {
    return (
      <span className="inline-flex rounded-md bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-700">
        Hold
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white",
        position.status === "Open" && "verdict-blink",
        verdict === "exit-profit" ? "bg-emerald-600" : "bg-rose-600"
      )}
    >
      Exit
    </span>
  );
}

/** Max profit still ahead of the current live P&L. */
export function PositionProfitLeft({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const trade = position.source;

  const left = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    const spot = liveSpot(position, quote?.price);
    const maxProfit = optionsMaxProfitAmount(trade, spot);
    const profit = optionsPositionProfit(trade, spot);
    if (maxProfit == null || profit == null) return null;
    return Math.max(0, maxProfit - profit);
  }, [position, trade, getQuote, quoteRevision, optionMarksRevision]);

  if (left == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className={cn("options-money", NUMERIC_DISPLAY_CLASS, toneClass(left))}>
      <AnimatedCurrency roll={false} className="options-money" value={left} currency={currency} />
    </span>
  );
}

export function PositionRoi({ position }: { position: OptionsPositionView }) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const trade = position.source;

  const roi = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const quote = getQuote(trade);
    return optionsPositionRoi(trade, liveSpot(position, quote?.price));
  }, [position.status, trade, getQuote, quoteRevision, optionMarksRevision]);

  return (
    <AnimatedPercent roll={false} className="options-money" value={roi} decimals={1} />
  );
}
