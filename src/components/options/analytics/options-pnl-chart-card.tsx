"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { CalendarIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { PillSegment } from "@/components/ui/pill-segment";
import { DataPanel, PanelEmpty } from "@/components/data-panel";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useOptionMarksRevision } from "@/hooks/use-option-chain-marks";
import { useIsMobile } from "@/hooks/use-media-query";
import { useMarketQuotes } from "@/hooks/use-market-quotes";
import {
  buildDailyPnlChartSeries,
  DASHBOARD_TIMEFRAME_OPTIONS,
  emptyAnalyticsFilters,
  filterDailyPnlByTimeframe,
  filterDailyPnlTradingSessions,
  formatChartAxisMoney,
  formatMoney,
  type AnalyticsFilters,
} from "@/lib/analytics";
import { defaultListingMarketForCurrency, normalizeListingMarket } from "@/lib/equity-listing-markets";
import type { OptionsPositionView } from "@/lib/options-journal";
import {
  optionDailyCloseQueries,
  optionsDailyBookProfit,
  optionsDailyPnlFromCloses,
  optionsDailyPnlHistory,
  type OptionLegCloseSeries,
} from "@/lib/options-spread-mark";
import type { CurrencyCode } from "@/lib/settings";
import { cn } from "@/lib/utils";

const chartConfig = {
  pnl: { label: "P&L", color: "var(--chart-2)" },
} satisfies ChartConfig;

function paddedDomain(values: number[]): [number, number] {
  if (values.length === 0) return [-1, 1];
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const span = Math.max(max - min, 1);
  const pad = Math.max(span * 0.15, 1);
  return [min - pad, max + pad];
}

function Stat({
  label,
  value,
  tone,
  valueTitle,
}: {
  label: string;
  value: ReactNode;
  tone?: "profit" | "loss" | "neutral";
  valueTitle?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center bg-card px-2 py-3 sm:px-4">
      <p className="w-full text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.08em] text-muted-foreground sm:text-[10px] sm:tracking-[0.1em]">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 w-full truncate text-center text-sm font-semibold sm:text-[15px]",
          tone === "profit" && "text-emerald-600 dark:text-emerald-400",
          tone === "loss" && "text-rose-600 dark:text-rose-400",
          tone === "neutral" && "text-foreground"
        )}
        title={valueTitle}
      >
        {value}
      </p>
    </div>
  );
}

export function OptionsPnlChartCard({
  positions,
  currency,
}: {
  positions: OptionsPositionView[];
  currency: CurrencyCode;
}) {
  const [filters, setFilters] = useState<AnalyticsFilters>({
    ...emptyAnalyticsFilters(),
    timeframe: "7d",
  });
  const [dateOpen, setDateOpen] = useState(false);
  const isMobile = useIsMobile();
  const optionMarksRevision = useOptionMarksRevision();
  const { quoteRevision } = useMarketQuotes();
  const [closeSeries, setCloseSeries] = useState<OptionLegCloseSeries[]>([]);
  const historyQueries = useMemo(() => optionDailyCloseQueries(positions), [positions]);
  const historyKey = historyQueries
    .map((query) => `${query.symbol}|${query.expiry}|${query.strike}|${query.optionType}`)
    .sort()
    .join("\n");
  const historyFrom = useMemo(() => {
    const earliest = positions
      .map((position) => position.entryDate.slice(0, 10))
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort()[0];
    if (!earliest) return null;
    const start = parseISO(earliest);
    start.setDate(start.getDate() - 10);
    return format(start, "yyyy-MM-dd");
  }, [positions]);

  useEffect(() => {
    if (!historyFrom || historyQueries.length === 0) {
      setCloseSeries([]);
      return;
    }
    const controller = new AbortController();
    const to = format(new Date(), "yyyy-MM-dd");
    void (async () => {
      try {
        const response = await fetch("/api/option-chain/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ queries: historyQueries, from: historyFrom, to }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const payload = (await response.json()) as { series?: OptionLegCloseSeries[] };
        if (!controller.signal.aborted && Array.isArray(payload.series)) {
          setCloseSeries(payload.series);
        }
      } catch {
        // The live session bar still renders from marks saved in this browser.
      }
    })();
    return () => controller.abort();
  }, [historyFrom, historyKey, historyQueries]);

  const openCount = positions.filter((position) => position.status === "Open").length;
  const listingMarket = normalizeListingMarket(
    positions.find((position) => position.status === "Open")?.source.listingMarket ??
      positions[0]?.source.listingMarket ??
      defaultListingMarketForCurrency(currency)
  );

  const daily = useMemo(() => {
    void optionMarksRevision;
    void quoteRevision;
    const live = optionsDailyPnlHistory(positions);
    const past = optionsDailyPnlFromCloses(positions, closeSeries);
    const liveDates = new Set(live.map((point) => point.date));
    return [...past.filter((point) => !liveDates.has(point.date)), ...live].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [closeSeries, optionMarksRevision, positions, quoteRevision]);

  const todayPnl = useMemo(() => {
    void optionMarksRevision;
    void quoteRevision;
    return optionsDailyBookProfit(positions);
  }, [optionMarksRevision, positions, quoteRevision]);

  const filteredDaily = useMemo(
    () =>
      filterDailyPnlTradingSessions(
        filterDailyPnlByTimeframe(daily, filters),
        listingMarket
      ),
    [daily, filters, listingMarket]
  );

  const chartSeries = useMemo(
    () => buildDailyPnlChartSeries(daily, filters, new Date(), listingMarket),
    [daily, filters, listingMarket]
  );

  const netPnl = useMemo(
    () => Math.round(filteredDaily.reduce((sum, point) => sum + point.pnl, 0) * 100) / 100,
    [filteredDaily]
  );
  const avgPnl = filteredDaily.length
    ? Math.round((netPnl / filteredDaily.length) * 100) / 100
    : null;
  const yDomain = paddedDomain(chartSeries.map((point) => point.pnl));

  const customRangeLabel =
    filters.customFrom || filters.customTo
      ? `${filters.customFrom ? format(filters.customFrom, "MMM d, yyyy") : "Start"} – ${
          filters.customTo ? format(filters.customTo, "MMM d, yyyy") : "End"
        }`
      : "Select dates";

  const datePicker =
    filters.timeframe === "custom" ? (
      <Popover open={dateOpen} onOpenChange={setDateOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 rounded-md border-border bg-background px-2.5 text-[11px] font-medium shadow-none sm:text-xs"
            />
          }
        >
          <CalendarIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="max-w-[10rem] truncate sm:max-w-none">{customRangeLabel}</span>
        </PopoverTrigger>
        <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] p-0" align="start">
          <Calendar
            mode="range"
            numberOfMonths={isMobile ? 1 : 2}
            selected={{ from: filters.customFrom, to: filters.customTo }}
            onSelect={(range) =>
              setFilters((current) => ({
                ...current,
                customFrom: range?.from,
                customTo: range?.to,
              }))
            }
          />
        </PopoverContent>
      </Popover>
    ) : null;

  const money = (value: number) => formatMoney(value, true, currency);

  return (
    <DataPanel
      title="P&L chart"
      subtitle="Daily mark-to-market P&L on your open positions"
      actionClassName="sm:max-w-none"
      action={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <PillSegment
            layoutId="options-pnl-chart-range"
            aria-label="P&L chart range"
            value={filters.timeframe}
            onValueChange={(timeframe) => setFilters((current) => ({ ...current, timeframe }))}
            options={DASHBOARD_TIMEFRAME_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
          {datePicker}
        </div>
      }
    >
      {positions.length === 0 ? (
        <PanelEmpty
          title="No options positions"
          hint="Log an options position to track daily P&L here."
        />
      ) : filteredDaily.length === 0 ? (
        <PanelEmpty
          title="No daily P&L in this period"
          hint="Try a wider timeframe. Bars appear once option marks are in for a session."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid w-full min-w-0 grid-cols-2 gap-px overflow-hidden rounded-lg border-2 border-border bg-border/70 md:grid-cols-4">
            <Stat
              label="Period P&L"
              value={<AnimatedNumber roll={false} value={netPnl} format={money} />}
              valueTitle={money(netPnl)}
              tone={netPnl > 0 ? "profit" : netPnl < 0 ? "loss" : "neutral"}
            />
            <Stat
              label="Avg P/L"
              value={
                avgPnl != null ? <AnimatedNumber roll={false} value={avgPnl} format={money} /> : "—"
              }
              valueTitle={avgPnl != null ? money(avgPnl) : "—"}
              tone={
                avgPnl == null
                  ? "neutral"
                  : avgPnl > 0
                    ? "profit"
                    : avgPnl < 0
                      ? "loss"
                      : "neutral"
              }
            />
            <Stat label="Open positions" value={String(openCount)} />
            <Stat
              label="Today's P/L"
              value={<AnimatedNumber roll={false} value={todayPnl} format={money} />}
              valueTitle={money(todayPnl)}
              tone={todayPnl > 0 ? "profit" : todayPnl < 0 ? "loss" : "neutral"}
            />
          </div>

          <ChartContainer config={chartConfig} className="h-[220px] w-full min-w-0">
            <BarChart
              key={filters.timeframe}
              data={chartSeries}
              margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
              barCategoryGap="28%"
            >
              <CartesianGrid vertical={false} strokeDasharray="2 4" className="stroke-border/60" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={isMobile ? 16 : 24}
                className="text-[10px]"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                width={isMobile ? 64 : 72}
                domain={yDomain}
                tickCount={5}
                tickFormatter={(value) => formatChartAxisMoney(Number(value), currency)}
                className="text-[10px]"
              />
              <ReferenceLine y={0} className="stroke-border" strokeWidth={1} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as { date?: string } | undefined;
                      if (!row?.date) return "";
                      return format(parseISO(row.date), "MMM d, yyyy");
                    }}
                    formatter={(value, _name, item) => {
                      const row = item?.payload as { trades?: number } | undefined;
                      const pnl = Number(value);
                      const trades = row?.trades ?? 0;
                      if (pnl === 0 && trades === 0) {
                        return <div className="text-muted-foreground">No session</div>;
                      }
                      return (
                        <div className="space-y-0.5">
                          <div>P&L: {money(pnl)}</div>
                          <div>Positions: {trades}</div>
                        </div>
                      );
                    }}
                  />
                }
              />
              <Bar dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={40}>
                {chartSeries.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={
                      entry.pnl === 0 ? "transparent" : entry.pnl >= 0 ? "#10b981" : "#f43f5e"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        </div>
      )}
    </DataPanel>
  );
}
