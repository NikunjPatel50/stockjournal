"use client";

import { useMemo, useState } from "react";
import { DataPanel, PanelEmpty } from "@/components/data-panel";
import { ScreenerChartButton } from "@/components/screener/screener-chart-button";
import { ScreenerLoadProgress } from "@/components/screener/screener-load-progress";
import { ScreenerRefreshButton } from "@/components/screener/screener-refresh-button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useScreenerStream } from "@/hooks/use-screener-stream";
import { formatMarketPrice } from "@/lib/journal-types";
import { changeToneClass, formatChangePercent, formatScreenerStamp } from "@/lib/screener/format";
import type {
  FoSupertrendPayload,
  FoSupertrendRow,
} from "@/lib/screener/load-fo-supertrend";
import { SUPERTREND_RULES } from "@/lib/screener/supertrend";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

function flipTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function SupertrendSparkline({
  points,
}: {
  points: FoSupertrendRow["sparkline"];
}) {
  if (points.length < 2) {
    return <span className="text-muted-foreground">—</span>;
  }

  const width = 148;
  const height = 36;
  const pad = 2;
  const values = points.flatMap((point) => [point.close, point.supertrend]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (index: number) =>
    pad + (index / (points.length - 1)) * (width - pad * 2);
  const y = (value: number) =>
    height - pad - ((value - min) / span) * (height - pad * 2);

  const closePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(point.close)}`)
    .join(" ");

  const segments: Array<{ d: string; up: boolean }> = [];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1]!;
    const to = points[index]!;
    segments.push({
      d: `M${x(index - 1)} ${y(from.supertrend)} L${x(index)} ${y(to.supertrend)}`,
      up: to.direction === "up",
    });
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-9 w-[9.25rem]"
      aria-hidden
    >
      <path
        d={closePath}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        className="text-muted-foreground/35"
      />
      {segments.map((segment, index) => (
        <path
          key={index}
          d={segment.d}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          className={
            segment.up
              ? "stroke-emerald-500 dark:stroke-emerald-400"
              : "stroke-rose-500 dark:stroke-rose-400"
          }
        />
      ))}
    </svg>
  );
}

export function OptionsSupertrendScreener() {
  const { data, error, loading, progress, counts, reload } =
    useScreenerStream<FoSupertrendPayload>("/api/screener/fo-supertrend?v=6");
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

  const rules = [
    "F&O stocks only",
    "1 hour chart",
    `Supertrend length ${SUPERTREND_RULES.length}, factor ${SUPERTREND_RULES.factor}`,
    `Listed when Supertrend flipped in the last ${SUPERTREND_RULES.lookbackHours} trading hours (six 1H candles)`,
    "Green line = new uptrend, red line = new downtrend",
  ];

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2">
        {rules.map((rule) => (
          <li
            key={rule}
            className="rounded-full border border-border/70 bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
          >
            {rule}
          </li>
        ))}
      </ul>
    <DataPanel
      title="Supertrend flip"
      subtitle={
        data
          ? `${data.rows.length} of ${data.scanned} F&O stocks · ${formatScreenerStamp(null, data.asOf)}`
          : "Scanning 1H Supertrend on the NSE F&O list."
      }
      action={
        <div className="flex items-center gap-2">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search symbol"
            aria-label="Search Supertrend screener"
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
            fetchingLabel="Loading 1H Supertrend…"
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
            title="No flips"
            hint={`No F&O stock flipped Supertrend (${SUPERTREND_RULES.length}, ${SUPERTREND_RULES.factor}) in the last ${SUPERTREND_RULES.lookbackHours} trading hours.`}
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Symbol</TableHead>
                <TableHead>Sector</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>1H Supertrend</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">1H</TableHead>
                <TableHead className="text-right">Flipped</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <SupertrendRow key={row.ticker} row={row} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DataPanel>
    </div>
  );
}

function SupertrendRow({ row }: { row: FoSupertrendRow }) {
  const up = row.direction === "up";
  return (
    <TableRow>
      <TableCell className="px-2.5 py-2.5">
        <div className="flex min-w-0 items-start gap-1.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{row.ticker}</p>
            <p className="truncate text-[11px] text-muted-foreground">{row.name}</p>
          </div>
          <ScreenerChartButton
            ticker={row.ticker}
            label={row.name}
            interval="60"
          />
        </div>
      </TableCell>
      <TableCell className="px-2.5 py-2.5 text-sm text-muted-foreground">
        {row.sectorLabel ?? "—"}
      </TableCell>
      <TableCell className="px-2.5 py-2.5">
        <span
          className={cn(
            "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
            up
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
          )}
        >
          {up ? "Bullish" : "Bearish"}
        </span>
      </TableCell>
      <TableCell className="px-2.5 py-2.5">
        <SupertrendSparkline points={row.sparkline} />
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
        {flipTime(row.flippedAt)}
      </TableCell>
    </TableRow>
  );
}
