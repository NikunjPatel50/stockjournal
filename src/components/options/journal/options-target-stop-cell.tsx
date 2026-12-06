"use client";

import { useMemo } from "react";
import { useOptionMarksRevision } from "@/hooks/use-option-chain-marks";
import { useMarketQuotes } from "@/hooks/use-market-quotes";
import type { OptionsPositionView } from "@/lib/options-journal";
import type { CurrencyCode } from "@/lib/settings";
import { optionsTargetStopProgress } from "@/lib/options-spread-mark";
import { cn } from "@/lib/utils";

export function OptionsTargetStopCell({
  position,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const trade = position.source;
  const isOpen = position.status === "Open";
  const { getQuote, quoteRevision, loading: quotesLoading } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();

  const progress = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    const spot = isOpen ? (getQuote(trade)?.price ?? null) : null;
    const { pnl, targetPct, stopPct, atTarget, marksPending } =
      optionsTargetStopProgress(trade, spot);
    return {
      pnl,
      targetPct,
      stopPct,
      atTarget,
      marksPending,
      waiting:
        marksPending || (isOpen && spot == null && quotesLoading),
    };
  }, [trade, isOpen, getQuote, quoteRevision, optionMarksRevision, quotesLoading]);

  if (progress.waiting && progress.pnl === 0) {
    return (
      <span className="mx-auto block h-[3.25rem] w-full animate-pulse rounded-lg bg-muted" />
    );
  }

  const towardStop = progress.stopPct > 0 && progress.stopPct >= progress.targetPct;
  const pct = towardStop ? progress.stopPct : progress.targetPct;
  const text =
    progress.atTarget
      ? "At target"
      : progress.marksPending
        ? "Syncing marks…"
      : progress.stopPct >= 100
        ? "At stop"
        : towardStop
          ? `${Math.round(progress.stopPct)}% to stop`
          : progress.targetPct > 0
            ? `${Math.round(progress.targetPct)}% to target`
            : "At entry";
  const tone = towardStop || progress.stopPct >= 100
    ? "text-rose-700 dark:text-rose-300"
    : progress.targetPct > 0
      ? "text-emerald-700 dark:text-emerald-300"
      : "text-muted-foreground";

  return (
    <div
      className="mx-auto w-full"
      title={text}
      role="img"
      aria-label={text}
      onClick={(event) => event.stopPropagation()}
    >
      <p className={cn("mb-1.5 truncate text-center text-[11px] font-medium leading-none", tone)}>
        {text}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            towardStop || progress.stopPct >= 100
              ? "bg-rose-500"
              : progress.targetPct > 0
                ? "bg-emerald-500"
                : "bg-transparent"
          )}
          style={{ width: pct > 0 ? `${pct}%` : "0%" }}
        />
      </div>
    </div>
  );
}
