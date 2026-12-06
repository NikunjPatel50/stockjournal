"use client";

import { LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  openNseTradingViewDailyChart,
  openNseTradingViewHourlyChart,
  openTradingViewDailySymbol,
} from "@/lib/tradingview";
import { cn } from "@/lib/utils";

export function ScreenerChartButton({
  ticker,
  symbol,
  label,
  className,
  interval = "D",
}: {
  ticker?: string;
  symbol?: string | null;
  label?: string;
  className?: string;
  interval?: "D" | "60";
}) {
  const name = label ?? ticker ?? symbol ?? "chart";
  const timeframe = interval === "60" ? "1 hour" : "daily";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className={cn(
        "size-6 shrink-0 text-muted-foreground hover:text-foreground",
        className
      )}
      title={`Open TradingView chart (${timeframe})`}
      aria-label={`Open ${name} ${timeframe} chart on TradingView`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (interval === "60" && ticker) {
          openNseTradingViewHourlyChart(ticker);
          return;
        }
        if (symbol) {
          openTradingViewDailySymbol(symbol);
          return;
        }
        if (ticker) openNseTradingViewDailyChart(ticker);
      }}
    >
      <LineChart className="size-3.5" />
    </Button>
  );
}
