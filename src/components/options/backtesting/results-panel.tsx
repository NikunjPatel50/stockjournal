"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadEquityPng, downloadText, summaryToCsv, tradesToCsv } from "@/lib/backtest/export";
import type { BacktestRun, BacktestTrade, ExitReason } from "@/lib/backtest/types";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

function inr(value: number) {
  const formatted = Math.abs(value).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });
  return `${value < 0 ? "-" : ""}₹${formatted}`;
}

function tone(value: number) {
  if (value > 0) return "text-emerald-600 dark:text-emerald-400";
  if (value < 0) return "text-rose-600 dark:text-rose-400";
  return "text-foreground";
}

const REASONS: ExitReason[] = [
  "sl",
  "target",
  "trailing",
  "combined_sl",
  "combined_target",
  "time",
  "expiry",
];

export function ResultsPanel({ run }: { run: BacktestRun | null }) {
  const [reason, setReason] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<"date" | "pnl" | "equity">("date");
  const [sortDesc, setSortDesc] = useState(false);
  const [openTrade, setOpenTrade] = useState<BacktestTrade | null>(null);

  const trades = useMemo(() => {
    if (!run) return [];
    const filtered = run.result.trades.filter((trade) => {
      if (reason !== "all" && trade.exitReason !== reason) return false;
      if (!query.trim()) return true;
      const blob = `${trade.date} ${trade.legs.map((leg) => leg.strike).join(" ")}`;
      return blob.includes(query.trim());
    });
    const sorted = [...filtered].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      if (left < right) return sortDesc ? 1 : -1;
      if (left > right) return sortDesc ? -1 : 1;
      return 0;
    });
    return sorted;
  }, [query, reason, run, sortDesc, sortKey]);

  if (!run) {
    return (
      <section className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
        Run a backtest to see the equity curve, drawdown, and trade log.
      </section>
    );
  }

  const summary = run.result.summary;
  const cards: { label: string; value: string; signed?: number }[] = [
    { label: "Net P&L", value: inr(summary.netPnl), signed: summary.netPnl },
    { label: "Gross P&L", value: inr(summary.grossPnl), signed: summary.grossPnl },
    { label: "Trades", value: String(summary.trades) },
    { label: "Win rate", value: `${summary.winRate.toFixed(1)}%` },
    { label: "Average win", value: inr(summary.averageWin), signed: summary.averageWin },
    { label: "Average loss", value: inr(summary.averageLoss), signed: summary.averageLoss },
    {
      label: "Profit factor",
      value: summary.profitFactor == null ? "∞" : summary.profitFactor.toFixed(2),
    },
    { label: "Max drawdown", value: inr(summary.maxDrawdown), signed: summary.maxDrawdown },
    { label: "Max drawdown %", value: `${summary.maxDrawdownPct.toFixed(1)}%` },
    { label: "Return on capital", value: `${summary.returnOnCapital.toFixed(1)}%`, signed: summary.returnOnCapital },
    { label: "Sharpe", value: summary.sharpe.toFixed(2) },
    { label: "Avg duration", value: `${summary.averageDurationMinutes} min` },
  ];

  function toggleSort(key: "date" | "pnl" | "equity") {
    if (sortKey === key) setSortDesc((value) => !value);
    else {
      setSortKey(key);
      setSortDesc(key !== "date");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{run.strategyName}</h2>
          <p className="text-xs text-muted-foreground">
            Version {run.version} · {new Date(run.finishedAt).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border border-border px-2 py-1 text-xs"
            onClick={() => downloadText(`${run.strategyName}-trades.csv`, tradesToCsv(run.result.trades))}
          >
            Trades CSV
          </button>
          <button
            type="button"
            className="rounded-md border border-border px-2 py-1 text-xs"
            onClick={() => downloadText(`${run.strategyName}-summary.csv`, summaryToCsv(run.result))}
          >
            Summary CSV
          </button>
          <button
            type="button"
            className="rounded-md border border-border px-2 py-1 text-xs"
            onClick={() => downloadEquityPng(run.result.equity, `${run.strategyName}-equity.png`)}
          >
            Equity PNG
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-border bg-card/40 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {card.label}
            </p>
            <p className={cn("mt-1 text-sm font-semibold", NUMERIC_CLASS, card.signed != null && tone(card.signed))}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {run.result.trades.length === 0 ? (
        <p className="rounded-lg border border-border px-3 py-6 text-sm text-muted-foreground">
          This run produced no trades. Widen the dates or relax the entry filters.
        </p>
      ) : (
        <>
          <ChartContainer config={{ equity: { label: "Equity", color: "#10b981" }, drawdown: { label: "Drawdown", color: "#f43f5e" } }} className="aspect-auto h-56 w-full">
            <AreaChart data={run.result.equity} margin={{ left: 8, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={28} tick={{ fontSize: 10 }} />
              <YAxis tickLine={false} axisLine={false} width={64} tick={{ fontSize: 10 }} tickFormatter={(value) => inr(Number(value))} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area dataKey="drawdown" stroke="#f43f5e" fill="#f43f5e33" strokeWidth={1.5} isAnimationActive={false} />
              <Area dataKey="equity" stroke="#10b981" fill="#10b98133" strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ChartContainer>

          <div className="grid gap-3 lg:grid-cols-2">
            <ChartContainer config={{ pnl: { label: "Daily P&L", color: "#64748b" } }} className="aspect-auto h-44">
              <BarChart data={run.result.daily}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tick={{ fontSize: 10 }} />
                <YAxis hide />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="pnl" fill="#64748b" isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
            <ChartContainer config={{ count: { label: "Trades", color: "#0ea5e9" } }} className="aspect-auto h-44">
              <BarChart data={run.result.histogram}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="#0ea5e9" isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          </div>

          <MonthlyHeatmap months={run.result.monthly} />

          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter by date or strike"
              aria-label="Filter trades"
              className="h-8 rounded-md border border-border bg-transparent px-2 text-sm"
            />
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-label="Filter by exit reason"
              className="h-8 rounded-md border border-border bg-transparent px-2 text-sm"
            >
              <option value="all">All exits</option>
              {REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[40rem] text-left text-xs">
              <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-2 py-2">
                    <button type="button" onClick={() => toggleSort("date")}>Date</button>
                  </th>
                  <th className="px-2 py-2">Entry</th>
                  <th className="px-2 py-2">Exit</th>
                  <th className="px-2 py-2">Legs</th>
                  <th className="px-2 py-2">Reason</th>
                  <th className="px-2 py-2 text-right">
                    <button type="button" onClick={() => toggleSort("pnl")}>P&L</button>
                  </th>
                  <th className="px-2 py-2 text-right">
                    <button type="button" onClick={() => toggleSort("equity")}>Equity</button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {trades.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-6 text-center text-muted-foreground">
                      No trades match this filter.
                    </td>
                  </tr>
                ) : (
                  trades.map((trade) => (
                    <tr key={trade.id} className="border-t border-border">
                      <td className="px-2 py-1.5">
                        <button
                          type="button"
                          className="underline-offset-2 hover:underline"
                          onClick={() => setOpenTrade(trade)}
                        >
                          {trade.date}
                        </button>
                      </td>
                      <td className={cn("px-2 py-1.5", NUMERIC_CLASS)}>{trade.entryTime}</td>
                      <td className={cn("px-2 py-1.5", NUMERIC_CLASS)}>{trade.exitTime}</td>
                      <td className="px-2 py-1.5">
                        {trade.legs.map((leg) => `${leg.action === "BUY" ? "B" : "S"} ${leg.optionType} ${leg.strike}`).join(", ")}
                      </td>
                      <td className="px-2 py-1.5">{trade.exitReason}</td>
                      <td className={cn("px-2 py-1.5 text-right", NUMERIC_CLASS, tone(trade.pnl))}>{inr(trade.pnl)}</td>
                      <td className={cn("px-2 py-1.5 text-right", NUMERIC_CLASS)}>{inr(trade.equity)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog open={openTrade != null} onOpenChange={(open) => !open && setOpenTrade(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openTrade ? `${openTrade.date} trade` : "Trade"}</DialogTitle>
          </DialogHeader>
          {openTrade ? (
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                {openTrade.entryTime} to {openTrade.exitTime} · {openTrade.exitReason}
                {openTrade.reentryIndex > 0 ? ` · re-entry ${openTrade.reentryIndex}` : ""}
              </p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-1">Leg</th>
                    <th className="py-1 text-right">Entry</th>
                    <th className="py-1 text-right">Exit</th>
                  </tr>
                </thead>
                <tbody>
                  {openTrade.legs.map((leg, index) => (
                    <tr key={`${leg.strike}-${index}`}>
                      <td className="py-1">
                        {leg.action} {leg.optionType} {leg.strike} · {leg.expiry} · {leg.lots} lot
                      </td>
                      <td className={cn("py-1 text-right", NUMERIC_CLASS)}>{leg.entryPrice.toFixed(2)}</td>
                      <td className={cn("py-1 text-right", NUMERIC_CLASS)}>{leg.exitPrice.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MonthlyHeatmap({ months }: { months: { month: string; pnl: number }[] }) {
  if (months.length === 0) return null;
  const max = Math.max(...months.map((month) => Math.abs(month.pnl)), 1);
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        Monthly returns
      </p>
      <div className="flex flex-wrap gap-2">
        {months.map((month) => {
          const strength = Math.min(1, Math.abs(month.pnl) / max);
          const background =
            month.pnl >= 0
              ? `rgba(16, 185, 129, ${0.15 + strength * 0.55})`
              : `rgba(244, 63, 94, ${0.15 + strength * 0.55})`;
          return (
            <div
              key={month.month}
              className="min-w-24 rounded-md px-2 py-1.5 text-xs"
              style={{ background }}
            >
              <p>{month.month}</p>
              <p className={cn(NUMERIC_CLASS, "font-medium")}>{inr(month.pnl)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ComparePanel({ runs }: { runs: BacktestRun[] }) {
  if (runs.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        Select 2 to 4 finished backtests to compare them.
      </p>
    );
  }
  const dates = [...new Set(runs.flatMap((run) => run.result.equity.map((point) => point.date)))].sort();
  const data = dates.map((date) => {
    const row: Record<string, string | number> = { date };
    for (const run of runs) {
      const point = run.result.equity.find((item) => item.date === date);
      row[run.id] = point ? point.equity - run.config.capital : 0;
    }
    return row;
  });
  const colors = ["#10b981", "#38bdf8", "#f59e0b", "#a78bfa"];
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-xs">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 pr-3">Metric</th>
              {runs.map((run) => (
                <th key={run.id} className="py-1 pr-3">{run.strategyName}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Net P&L", (run: BacktestRun) => inr(run.result.summary.netPnl)],
                ["Win rate", (run: BacktestRun) => `${run.result.summary.winRate.toFixed(1)}%`],
                ["Profit factor", (run: BacktestRun) => run.result.summary.profitFactor?.toFixed(2) ?? "∞"],
                ["Max drawdown", (run: BacktestRun) => inr(run.result.summary.maxDrawdown)],
                ["Sharpe", (run: BacktestRun) => run.result.summary.sharpe.toFixed(2)],
                ["Trades", (run: BacktestRun) => String(run.result.summary.trades)],
              ] as const
            ).map(([label, read]) => (
              <tr key={label} className="border-t border-border">
                <td className="py-1.5 pr-3">{label}</td>
                {runs.map((run) => (
                  <td key={run.id} className={cn("py-1.5 pr-3 text-right", NUMERIC_CLASS)}>
                    {read(run)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ChartContainer
        config={Object.fromEntries(runs.map((run, index) => [run.id, { label: run.strategyName, color: colors[index] }]))}
        className="aspect-auto h-64"
      >
        <LineChart data={data} margin={{ left: 8, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={28} tick={{ fontSize: 10 }} />
          <YAxis tickFormatter={(value) => inr(Number(value))} width={64} tick={{ fontSize: 10 }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          {runs.map((run, index) => (
            <Line key={run.id} dataKey={run.id} name={run.strategyName} stroke={colors[index]} dot={false} strokeWidth={2} isAnimationActive={false} />
          ))}
        </LineChart>
      </ChartContainer>
    </div>
  );
}
