"use client";

import { useMemo, useState } from "react";
import { Cell, Pie, PieChart } from "recharts";
import { PieChart as PieChartIcon, Table2 } from "lucide-react";
import { DataPanel, PanelEmpty } from "@/components/data-panel";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { PillSegment } from "@/components/ui/pill-segment";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/analytics";
import {
  overnightRiskTone,
  type OvernightExposureRow,
  type OvernightRiskSummary,
} from "@/lib/overnight-risk";
import type { CurrencyCode } from "@/lib/settings";
import { DEFAULT_CURRENCY } from "@/lib/settings";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

const SLICE_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#6366f1",
  "#f97316",
  "#14b8a6",
];

type ExposureView = "chart" | "table";

type RowWithShare = OvernightExposureRow & {
  id: string;
  share: number;
  color: string;
};

const TONE_DOT_CLASS = {
  safe: "bg-emerald-500",
  warn: "bg-amber-500",
  danger: "bg-rose-500",
} as const;

const TONE_TEXT_CLASS = {
  safe: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-400",
  danger: "text-rose-600 dark:text-rose-400",
} as const;

const headClass =
  "h-9 bg-muted/40 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";
const numericHeadClass = cn(headClass, "text-right");
const cellClass = "px-3 py-2.5 text-xs";
const numericCellClass = cn(cellClass, "text-right whitespace-nowrap", NUMERIC_CLASS);

function gapLabel(kind: OvernightRiskSummary["marketGapKind"]) {
  if (kind === "weekend") return "weekend";
  if (kind === "holiday") return "holiday";
  return "overnight";
}

function formatShare(share: number) {
  if (share > 0 && share < 1) return "<1%";
  return `${Math.round(share)}%`;
}

function formatQtyPrice(quantity: number, price: number) {
  return `${quantity.toLocaleString()} × ${price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function MetricCell({
  label,
  value,
  subtext,
  dotClassName,
  valueClassName,
}: {
  label: string;
  value: string;
  subtext?: string;
  dotClassName?: string;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0 px-3 py-3">
      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <div className="mt-1 flex items-center gap-1.5">
        {dotClassName ? (
          <span
            className={cn("size-2 shrink-0 rounded-full", dotClassName)}
            aria-hidden
          />
        ) : null}
        <p
          className={cn(
            "truncate text-sm font-semibold text-foreground sm:text-[15px]",
            NUMERIC_CLASS,
            valueClassName
          )}
          title={value}
        >
          {value}
        </p>
      </div>
      {subtext ? (
        <p
          className={cn("mt-0.5 truncate text-[11px] text-muted-foreground", NUMERIC_CLASS)}
          title={subtext}
        >
          {subtext}
        </p>
      ) : null}
    </div>
  );
}

function GapChip({ kind }: { kind: OvernightExposureRow["gapRisk"] }) {
  if (kind === "overnight") return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border/70 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-foreground">
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          kind === "weekend" ? "bg-amber-500" : "bg-sky-500"
        )}
        aria-hidden
      />
      {kind === "weekend" ? "Weekend" : "Holiday"}
    </span>
  );
}

const EXPOSURE_VIEW_OPTIONS = [
  { value: "chart" as const, label: "Chart", icon: PieChartIcon },
  { value: "table" as const, label: "Table", icon: Table2 },
];

function ExposureViewToggle({
  value,
  onChange,
}: {
  value: ExposureView;
  onChange: (value: ExposureView) => void;
}) {
  return (
    <PillSegment
      layoutId="overnight-exposure-view"
      aria-label="Overnight exposure view"
      value={value}
      onValueChange={onChange}
      compact
      options={EXPOSURE_VIEW_OPTIONS.map(({ value: optionValue, label, icon: Icon }) => ({
        value: optionValue,
        label: (
          <>
            <Icon
              className="size-3.5 shrink-0"
              strokeWidth={value === optionValue ? 2.25 : 2}
              aria-hidden
            />
            <span>{label}</span>
          </>
        ),
      }))}
    />
  );
}

function ExposureTable({
  rows,
  totalExposed,
  currency,
}: {
  rows: RowWithShare[];
  totalExposed: number;
  currency: CurrencyCode;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border/80 bg-muted/10">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border/70 hover:bg-transparent">
              <TableHead className={headClass}>Symbol</TableHead>
              <TableHead className={numericHeadClass}>Position</TableHead>
              <TableHead className={numericHeadClass}>Notional</TableHead>
              <TableHead className={cn(numericHeadClass, "w-[7.5rem]")}>
                Share
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} className="border-border/50">
                <TableCell className={cellClass}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                      aria-hidden
                    />
                    <span className="font-semibold text-foreground">
                      {row.ticker}
                    </span>
                    <GapChip kind={row.gapRisk} />
                  </span>
                </TableCell>
                <TableCell
                  className={cn(numericCellClass, "text-muted-foreground")}
                >
                  {formatQtyPrice(row.quantity, row.priceUsed)}
                </TableCell>
                <TableCell className={cn(numericCellClass, "font-semibold")}>
                  {formatMoney(row.notionalAtRisk, false, currency)}
                </TableCell>
                <TableCell className={cn(cellClass, "text-right align-middle")}>
                  <div className="flex items-center justify-end gap-2">
                    <div className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-muted sm:block">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(row.share, 3)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                    <span className={cn("w-9 text-right text-muted-foreground", NUMERIC_CLASS)}>
                      {formatShare(row.share)}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="border-t border-border/70 bg-muted/30 hover:bg-muted/30">
              <TableCell
                colSpan={2}
                className="px-3 py-2 text-[11px] font-medium text-muted-foreground"
              >
                Total ({rows.length} {rows.length === 1 ? "position" : "positions"})
              </TableCell>
              <TableCell className={cn(numericCellClass, "py-2 font-semibold text-foreground")}>
                {formatMoney(totalExposed, false, currency)}
              </TableCell>
              <TableCell className={cn(numericCellClass, "py-2 text-muted-foreground")}>
                100%
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ExposureChartPanel({
  rows,
  totalExposed,
  currency,
}: {
  rows: RowWithShare[];
  totalExposed: number;
  currency: CurrencyCode;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const tickerCounts = new Map<string, number>();
    for (const row of rows) {
      tickerCounts.set(row.ticker, (tickerCounts.get(row.ticker) ?? 0) + 1);
    }

    return rows.map((row) => {
      const count = tickerCounts.get(row.ticker) ?? 1;
      const name =
        count > 1
          ? `${row.ticker} · ${row.quantity} @ ${row.priceUsed.toFixed(2)}`
          : row.ticker;

      return {
        id: row.id,
        name,
        ticker: row.ticker,
        value: row.notionalAtRisk,
        share: row.share,
        quantity: row.quantity,
        priceUsed: row.priceUsed,
        gapRisk: row.gapRisk,
        fill: row.color,
      };
    });
  }, [rows]);

  const chartConfig = useMemo(() => {
    const config: ChartConfig = {};
    for (const row of chartData) {
      config[row.id] = { label: row.name, color: row.fill };
    }
    return config;
  }, [chartData]);

  const activeRow = useMemo(
    () => (activeId ? rows.find((row) => row.id === activeId) ?? null : null),
    [activeId, rows]
  );

  return (
    <div className="grid grid-cols-1 items-center gap-4 pt-1 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-5">
      <div className="relative mx-auto aspect-square w-full max-w-[150px] shrink-0">
        <ChartContainer
          config={chartConfig}
          initialDimension={{ width: 190, height: 190 }}
          className="aspect-square h-full w-full"
        >
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(_value, _name, item) => {
                    const row = item?.payload as
                      | {
                          name?: string;
                          value?: number;
                          share?: number;
                          quantity?: number;
                          priceUsed?: number;
                          gapRisk?: OvernightExposureRow["gapRisk"];
                        }
                      | undefined;
                    if (!row) return null;
                    return (
                      <div className="space-y-1 text-xs">
                        <div className="font-semibold">{row.name}</div>
                        <div className="text-muted-foreground">
                          {formatQtyPrice(row.quantity ?? 0, row.priceUsed ?? 0)}
                        </div>
                        <div className={NUMERIC_CLASS}>
                          {formatMoney(row.value ?? 0, false, currency)} ·{" "}
                          {formatShare(row.share ?? 0)}
                        </div>
                        {row.gapRisk && row.gapRisk !== "overnight" ? (
                          <div className="capitalize text-muted-foreground">
                            {row.gapRisk} gap
                          </div>
                        ) : null}
                      </div>
                    );
                  }}
                />
              }
            />
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="77%"
              outerRadius="89%"
              stroke="none"
              paddingAngle={chartData.length > 1 ? 3 : 0}
              cornerRadius={chartData.length > 1 ? 4 : 0}
              isAnimationActive={false}
              onMouseLeave={() => setActiveId(null)}
            >
              {chartData.map((entry) => {
                const isDimmed = activeId !== null && activeId !== entry.id;
                return (
                  <Cell
                    key={entry.id}
                    fill={entry.fill}
                    opacity={isDimmed ? 0.35 : 1}
                    className="cursor-pointer transition-opacity duration-150"
                    onMouseEnter={() => setActiveId(entry.id)}
                  />
                );
              })}
            </Pie>
          </PieChart>
        </ChartContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {activeRow ? (
            <>
              <span className="flex max-w-full items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: activeRow.color }}
                  aria-hidden
                />
                <span className="truncate">{activeRow.ticker}</span>
              </span>
              <span
                className={cn(
                  "mt-0.5 max-w-full truncate text-sm font-semibold text-foreground",
                  NUMERIC_CLASS
                )}
              >
                {formatMoney(activeRow.notionalAtRisk, false, currency)}
              </span>
              <span
                className={cn(
                  "mt-0.5 text-[11px] text-muted-foreground",
                  NUMERIC_CLASS
                )}
              >
                {formatShare(activeRow.share)} share
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Total
              </span>
              <span
                className={cn(
                  "mt-0.5 max-w-full truncate text-sm font-semibold text-foreground",
                  NUMERIC_CLASS
                )}
              >
                {formatMoney(totalExposed, false, currency)}
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground">
                {rows.length} {rows.length === 1 ? "position" : "positions"}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          <span>Position breakdown</span>
          <span>Notional · Share</span>
        </div>
        <div className="max-h-[216px] divide-y divide-border/50 overflow-y-auto border-y border-border/70">
          {rows.map((row) => {
            const isActive = activeId === row.id;
            return (
              <div
                key={row.id}
                onMouseEnter={() => setActiveId(row.id)}
                onMouseLeave={() => setActiveId(null)}
                className={cn(
                  "px-3 py-2.5 transition-colors",
                  isActive ? "bg-muted/45" : "hover:bg-muted/30"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                      aria-hidden
                    />
                    <span className="truncate text-xs font-semibold text-foreground">
                      {row.ticker}
                    </span>
                    <GapChip kind={row.gapRisk} />
                  </div>
                  <div className="flex shrink-0 items-baseline gap-2">
                    <span
                      className={cn(
                        "text-xs font-semibold text-foreground",
                        NUMERIC_CLASS
                      )}
                    >
                      {formatMoney(row.notionalAtRisk, false, currency)}
                    </span>
                    <span
                      className={cn(
                        "min-w-[2.5rem] text-right text-[11px] font-medium text-muted-foreground",
                        NUMERIC_CLASS
                      )}
                    >
                      {formatShare(row.share)}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <span
                    className={cn(
                      "shrink-0 text-[11px] text-muted-foreground",
                      NUMERIC_CLASS
                    )}
                  >
                    {formatQtyPrice(row.quantity, row.priceUsed)}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/80">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${Math.max(row.share, 2)}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function OvernightRiskCard({
  summary,
  currency = DEFAULT_CURRENCY,
  className,
}: {
  summary: OvernightRiskSummary;
  currency?: CurrencyCode;
  className?: string;
}) {
  const [view, setView] = useState<ExposureView>("chart");
  const hasEquity = summary.accountEquity > 0;
  const gap = gapLabel(summary.marketGapKind);
  const tone = overnightRiskTone(summary.exposedPct);

  const rowsWithShare = useMemo<RowWithShare[]>(
    () =>
      summary.rows.map((row, index) => ({
        ...row,
        id: `${row.tradeId}-${index}`,
        share: summary.totalExposed
          ? (row.notionalAtRisk / summary.totalExposed) * 100
          : 0,
        color: SLICE_COLORS[index % SLICE_COLORS.length],
      })),
    [summary.rows, summary.totalExposed]
  );

  const largest = rowsWithShare[0] ?? null;

  if (summary.rows.length === 0) {
    return (
      <DataPanel
        title="Overnight exposure"
        subtitle="Capital carried through the next market gap"
        className={className}
      >
        <PanelEmpty
          title="No open positions"
          hint="Nothing is exposed to the next overnight or weekend gap."
        />
      </DataPanel>
    );
  }

  return (
    <DataPanel
      title="Overnight exposure"
      subtitle={`Open positions carried through the next ${gap} gap`}
      action={<ExposureViewToggle value={view} onChange={setView} />}
      actionClassName="w-auto self-start sm:self-auto"
      className={className}
      bodyClassName="flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted/30 p-1 sm:grid-cols-4 [&>:first-child]:rounded-lg [&>:first-child]:bg-[#133e35] [&>:first-child_p]:text-emerald-50 [&>:first-child_span]:text-emerald-50">
        <MetricCell
          label="Total exposure"
          value={formatMoney(summary.totalExposed, false, currency)}
          subtext={`${summary.rows.length} ${summary.rows.length === 1 ? "position" : "positions"}`}
        />
        <MetricCell
          label="% of equity"
          value={hasEquity ? `${summary.exposedPct.toFixed(0)}%` : "—"}
          subtext={
            hasEquity
              ? tone === "danger"
                ? "High exposure"
                : tone === "warn"
                  ? "Moderate"
                  : "Conservative"
              : "Set equity"
          }
          dotClassName={hasEquity ? TONE_DOT_CLASS[tone] : undefined}
          valueClassName={hasEquity ? TONE_TEXT_CLASS[tone] : undefined}
        />
        <MetricCell
          label="Account equity"
          value={
            hasEquity
              ? formatMoney(summary.accountEquity, false, currency)
              : "Not set"
          }
          subtext="Capital base"
        />
        <MetricCell
          label="Top holding"
          value={largest ? largest.ticker : "—"}
          subtext={
            largest ? `${formatShare(largest.share)} of exposure` : undefined
          }
        />
      </div>

      {view === "table" ? (
        <ExposureTable
          rows={rowsWithShare}
          totalExposed={summary.totalExposed}
          currency={currency}
        />
      ) : (
        <ExposureChartPanel
          rows={rowsWithShare}
          totalExposed={summary.totalExposed}
          currency={currency}
        />
      )}
    </DataPanel>
  );
}
