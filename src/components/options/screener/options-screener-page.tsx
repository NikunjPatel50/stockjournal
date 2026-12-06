"use client";

import { useMemo, useState } from "react";
import { DataPanel, PanelEmpty } from "@/components/data-panel";
import { OptionsSupertrendScreener } from "@/components/options/screener/options-supertrend-screener";
import { ScreenerChartButton } from "@/components/screener/screener-chart-button";
import { ScreenerLoadProgress } from "@/components/screener/screener-load-progress";
import { ScreenerRefreshButton } from "@/components/screener/screener-refresh-button";
import { AppPageHeader } from "@/components/app-page-header";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useScreenerStream } from "@/hooks/use-screener-stream";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";
import { formatMarketPrice } from "@/lib/journal-types";
import { FO_MOMENTUM_RULES } from "@/lib/screener/fo-momentum";
import { changeToneClass, formatChangePercent, formatScreenerStamp } from "@/lib/screener/format";
import type { FoMomentumPayload, FoMomentumRow } from "@/lib/screener/load-fo-momentum";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

type OptionsScreenerTab = "momentum" | "supertrend";

const RULES = [
  "F&O stocks only",
  "Price above the 20, 50, and 200 EMA, with the averages stacked",
  `RSI above ${FO_MOMENTUM_RULES.rsiMin}`,
  `Latest candle closes through the 20-day high on ${FO_MOMENTUM_RULES.minVolumeMultiple}× volume`,
];

export function OptionsScreenerPage() {
  const [tab, setTab] = useState<OptionsScreenerTab>("momentum");
  const [opened, setOpened] = useState({
    momentum: true,
    supertrend: false,
  });

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <AppPageHeader
        eyebrow="Options"
        title="Screener"
        description="F&O scans: bullish daily momentum, and 1H Supertrend direction flips."
      />

      <Tabs
        value={tab}
        onValueChange={(next) => {
          const value = next === "supertrend" ? "supertrend" : "momentum";
          setTab(value);
          setOpened((current) =>
            current[value] ? current : { ...current, [value]: true }
          );
        }}
      >
        <div className="max-w-full overflow-x-auto">
          <TabsList variant="pill" className="w-max">
            <TabsTrigger value="momentum" className="after:hidden">
              Bullish momentum
            </TabsTrigger>
            <TabsTrigger value="supertrend" className="after:hidden">
              Supertrend 1H
            </TabsTrigger>
          </TabsList>
        </div>
      </Tabs>

      <div className={cn(tab === "momentum" ? undefined : "hidden")}>
        <FoMomentumScreener />
      </div>
      {opened.supertrend ? (
        <div className={cn(tab === "supertrend" ? undefined : "hidden")}>
          <OptionsSupertrendScreener />
        </div>
      ) : null}
    </div>
  );
}

function FoMomentumScreener() {
  const { data, error, loading, progress, counts, reload } =
    useScreenerStream<FoMomentumPayload>("/api/screener/fo-momentum?v=1");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const source = data?.rows ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return source;
    return source.filter((row) =>
      `${row.ticker} ${row.name} ${row.sectorLabel ?? ""}`
        .toLowerCase()
        .includes(needle)
    );
  }, [data, query]);

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2">
        {RULES.map((rule) => (
          <li
            key={rule}
            className="rounded-full border border-border/70 bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
          >
            {rule}
          </li>
        ))}
      </ul>

      <DataPanel
        title="Bullish momentum"
        subtitle={
          data
            ? `${data.rows.length} of ${data.scanned} F&O stocks · ${formatScreenerStamp(null, data.asOf)}`
            : "Scanning the NSE F&O stock list."
        }
        action={
          <div className="flex items-center gap-2">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search symbol"
              aria-label="Search screener"
              className="h-9 w-36 sm:w-44"
            />
            <ScreenerRefreshButton
              loading={loading}
              progress={progress}
              onRefresh={reload}
            />
          </div>
        }
        flush
      >
        {loading && !data ? (
          <div className="px-4 py-6 sm:px-5">
            <ScreenerLoadProgress
              fetchingLabel="Loading F&O prices…"
              itemLabel="stocks"
              progress={progress}
              counts={counts}
            />
          </div>
        ) : error && !data ? (
          <div className="p-4 sm:p-5">
            <PanelEmpty title="Scan failed" hint={error} />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4 sm:p-5">
            <PanelEmpty
              title="No matches"
              hint="No F&O stock currently has price above all three EMAs, RSI above 60, and a breakout candle on heavy volume."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Symbol</TableHead>
                  <TableHead>Sector</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Day</TableHead>
                  <TableHead className="text-right">RSI</TableHead>
                  <TableHead className="text-right">Volume</TableHead>
                  <TableHead className="text-right">Broke</TableHead>
                  <TableHead className="text-right">20 EMA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <MomentumRow key={row.ticker} row={row} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DataPanel>
    </div>
  );
}

function MomentumRow({ row }: { row: FoMomentumRow }) {
  const above20 =
    row.ema20 > 0 ? ((row.price - row.ema20) / row.ema20) * 100 : null;

  return (
    <TableRow>
      <TableCell className="px-2.5 py-2.5">
        <div className="flex min-w-0 items-start gap-1.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{row.ticker}</p>
            <p className="truncate text-[11px] text-muted-foreground">{row.name}</p>
          </div>
          <ScreenerChartButton ticker={row.ticker} label={row.name} />
        </div>
      </TableCell>
      <TableCell className="px-2.5 py-2.5 text-sm text-muted-foreground">
        {row.sectorLabel ?? "—"}
      </TableCell>
      <TableCell className={cn("px-2.5 py-2.5 text-right text-sm", NUMERIC_CLASS)}>
        {formatMarketPrice(row.price, "INR")}
      </TableCell>
      <TableCell
        className={cn(
          "px-2.5 py-2.5 text-right text-sm",
          NUMERIC_CLASS,
          changeToneClass(row.changePercent)
        )}
      >
        {formatChangePercent(row.changePercent)}
      </TableCell>
      <TableCell className={cn("px-2.5 py-2.5 text-right text-sm", NUMERIC_CLASS)}>
        {row.rsi.toFixed(1)}
      </TableCell>
      <TableCell className={cn("px-2.5 py-2.5 text-right text-sm", NUMERIC_CLASS)}>
        {row.volumeMultiple.toFixed(1)}×
      </TableCell>
      <TableCell className={cn("px-2.5 py-2.5 text-right text-sm", NUMERIC_CLASS)}>
        {formatMarketPrice(row.breakoutLevel, "INR")}
      </TableCell>
      <TableCell
        className={cn(
          "px-2.5 py-2.5 text-right text-sm text-emerald-600 dark:text-emerald-400",
          NUMERIC_CLASS
        )}
      >
        {above20 == null ? "—" : `+${above20.toFixed(1)}%`}
      </TableCell>
    </TableRow>
  );
}
