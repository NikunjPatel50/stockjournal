"use client";

import { useMemo } from "react";
import { format, parseISO } from "date-fns";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { quoteSpread, type ExitPlan } from "@/lib/options-exit-plan";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

const chartConfig = {
  expected: { label: "Expected", color: "#60a5fa" },
  expiry: { label: "Expiry", color: "#fb7185" },
} satisfies ChartConfig;

type Point = {
  spot: number;
  expected: number;
  expiry: number;
  expiryUp: number;
  expiryDown: number;
};

function atClose(ymd: string) {
  const date = parseISO(ymd.slice(0, 10));
  date.setHours(15, 30, 0, 0);
  return date;
}

function rupees(value: number) {
  const rounded = Math.round(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    signDisplay: "exceptZero",
  }).format(rounded);
}

function axisMoney(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(1)}L`;
  if (abs >= 1_000) return `${sign}₹${Math.round(abs / 1_000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

function axisSpot(value: number) {
  if (value >= 1_000) {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
  }
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(value);
}

function seriesFor(plan: ExitPlan, when: Date, scale: number): Point[] {
  const strikes = plan.quotes.map((leg) => leg.strike).filter((strike) => strike > 0);
  const anchor = plan.spot;
  const span = Math.max(anchor * 0.08, 1);
  const low = Math.min(anchor, ...(strikes.length ? strikes : [anchor])) - span;
  const high = Math.max(anchor, ...(strikes.length ? strikes : [anchor])) + span;
  const expiryAt = atClose(plan.expiry);
  const spots = new Set<number>();
  const steps = 80;
  for (let index = 0; index <= steps; index += 1) {
    spots.add(low + ((high - low) * index) / steps);
  }
  for (const strike of strikes) {
    if (strike >= low && strike <= high) spots.add(strike);
  }

  return [...spots]
    .filter((spot) => spot > 0)
    .sort((left, right) => left - right)
    .map((spot) => {
      const expected = quoteSpread(plan, spot, when).pnl * scale;
      const expiry = quoteSpread(plan, spot, expiryAt).pnl * scale;
      return {
        spot,
        expected,
        expiry,
        expiryUp: Math.max(0, expiry),
        expiryDown: Math.min(0, expiry),
      };
    });
}

function projectionBase(plan: ExitPlan, scale: number) {
  if (plan.maxLoss != null && plan.maxLoss > 0) return plan.maxLoss * scale;
  if (plan.maxProfit != null && plan.maxProfit > 0) return plan.maxProfit * scale;
  const premium = Math.abs(plan.entryNet) * scale;
  return premium > 0 ? premium : null;
}

function ProjectedBadge({
  pnl,
  pct,
  left,
}: {
  pnl: number;
  pct: number | null;
  left: string;
}) {
  const loss = pnl < 0;
  const pctLabel =
    pct == null ? "" : ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`;

  return (
    <div
      className="pointer-events-none absolute bottom-0.5 z-10 -translate-x-1/2"
      style={{ left }}
    >
      <p
        className={cn(
          "inline-flex items-center rounded-md px-2.5 py-1 text-[12px] font-semibold text-white shadow-md",
          loss ? "bg-rose-600" : "bg-emerald-600"
        )}
      >
        <span className={NUMERIC_CLASS}>
          Projected {loss ? "loss" : "profit"}: {rupees(pnl)}
          {pctLabel}
        </span>
      </p>
    </div>
  );
}

function standardDeviation(plan: ExitPlan) {
  const vols = plan.quotes.map((leg) => leg.iv).filter((iv) => iv > 0);
  if (!vols.length || plan.daysLeft <= 0) return null;
  const iv = vols.reduce((sum, value) => sum + value, 0) / vols.length;
  const move = plan.spot * iv * Math.sqrt(plan.daysLeft / 365);
  return move > plan.spot * 0.002 ? move : null;
}

function PayoffTooltip({
  active,
  payload,
  spot,
  when,
}: {
  active?: boolean;
  payload?: Array<{ payload?: Point }>;
  spot: number;
  when: Date;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const move = row.spot - spot;
  const movePct = spot > 0 ? (move / spot) * 100 : 0;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
      <p className="text-[10px] text-muted-foreground">When price is at</p>
      <p className={cn("text-sm font-semibold", NUMERIC_CLASS)}>
        {axisSpot(row.spot)}{" "}
        <span className={move < 0 ? "text-rose-500" : "text-emerald-500"}>
          {movePct > 0 ? "+" : ""}
          {movePct.toFixed(1)}% ({move > 0 ? "+" : "−"}
          {axisSpot(Math.abs(move))})
        </span>
      </p>
      <div className="mt-2 space-y-1 text-[11px]">
        <TooltipLine label={format(when, "EEE, d MMM")} value={row.expected} swatch="bg-sky-400" />
        <TooltipLine label="Expiry" value={row.expiry} swatch="bg-rose-400" />
      </div>
    </div>
  );
}

function TooltipLine({
  label,
  value,
  swatch,
}: {
  label: string;
  value: number;
  swatch: string;
}) {
  return (
    <p className="flex items-center justify-between gap-4">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span className={cn("size-1.5 rounded-full", swatch)} />
        {label}
      </span>
      <span
        className={cn(
          "font-medium",
          NUMERIC_CLASS,
          value > 0 ? "text-emerald-500" : value < 0 ? "text-rose-500" : "text-foreground"
        )}
      >
        {rupees(value)}
      </span>
    </p>
  );
}

export function OptionsPayoffChart({
  plan,
  when,
  spot,
  projectedPnl,
  projectedPct,
  onSpotChange,
  compact = false,
}: {
  plan: ExitPlan;
  when: Date;
  spot: number;
  /** Same rupee P&L as the position card above the chart. */
  projectedPnl?: number;
  /** Same percent as that P&L. */
  projectedPct?: number | null;
  onSpotChange?: (spot: number) => void;
  compact?: boolean;
}) {
  const scale = (plan.multiplier ?? 1) * Math.max(1, plan.contracts);
  const data = useMemo(() => seriesFor(plan, when, scale), [plan, when, scale]);
  const deviation = useMemo(() => standardDeviation(plan), [plan]);
  const modeled = quoteSpread(plan, spot, when).pnl * scale;
  const projected = projectedPnl ?? modeled;
  const base = projectionBase(plan, scale);
  const pct =
    projectedPct !== undefined
      ? projectedPct
      : base != null && base > 0
        ? (projected / base) * 100
        : null;

  if (data.length < 2) return null;

  const domainMin = data[0].spot;
  const domainMax = data[data.length - 1].spot;
  const span = domainMax - domainMin;
  const fraction = span > 0 ? Math.min(1, Math.max(0, (spot - domainMin) / span)) : 0.5;
  const markerLeft = `calc(48px + (100% - 56px) * ${fraction})`;

  const bands = deviation
    ? [
        { at: plan.spot - deviation * 2, label: "−2SD" },
        { at: plan.spot - deviation, label: "−1SD" },
        { at: plan.spot + deviation, label: "1SD" },
        { at: plan.spot + deviation * 2, label: "2SD" },
      ].filter((band) => band.at > data[0].spot && band.at < data[data.length - 1].spot)
    : [];

  return (
    <div className="space-y-2">
      <div className="px-1">
        <p className="text-[11px] text-muted-foreground">
          Blue is the expected P&L on {format(when, "d MMM")}. Rose is the payoff at expiry.
        </p>
      </div>
      <div className="relative">
      <ChartContainer
        config={chartConfig}
        className={cn("aspect-auto w-full", compact ? "h-44 sm:h-48" : "h-56 sm:h-64")}
      >
        <ComposedChart
          data={data}
          margin={{ top: 28, right: 8, bottom: 4, left: 0 }}
          onClick={(state) => {
            const next = Number(state?.activeLabel);
            if (Number.isFinite(next) && next > 0 && onSpotChange) onSpotChange(next);
          }}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="spot"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={axisSpot}
            tickLine={false}
            axisLine={false}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={axisMoney}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <ChartTooltip
            content={<PayoffTooltip spot={plan.spot} when={when} />}
          />
          <ReferenceLine y={0} stroke="var(--color-border)" />
          {bands.map((band) => (
            <ReferenceLine
              key={band.label}
              x={band.at}
              stroke="var(--color-muted-foreground)"
              strokeDasharray="2 4"
              strokeOpacity={0.45}
              label={{
                value: band.label,
                position: "top",
                fill: "var(--color-muted-foreground)",
                fontSize: 10,
              }}
            />
          ))}
          <ReferenceLine
            x={spot}
            stroke="var(--color-foreground)"
            strokeOpacity={0.85}
          />
          <Area
            dataKey="expiryUp"
            type="linear"
            stroke="none"
            fill="#34d399"
            fillOpacity={0.16}
            baseValue={0}
            isAnimationActive={false}
          />
          <Area
            dataKey="expiryDown"
            type="linear"
            stroke="none"
            fill="#fb7185"
            fillOpacity={0.16}
            baseValue={0}
            isAnimationActive={false}
          />
          <Line
            dataKey="expiry"
            type="linear"
            stroke="var(--color-expiry)"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="expected"
            type="monotone"
            stroke="var(--color-expected)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
      <div
        className="pointer-events-none absolute top-1 z-10 -translate-x-1/2"
        style={{ left: markerLeft }}
      >
        <p
          className={cn(
            "whitespace-nowrap rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm",
            NUMERIC_CLASS
          )}
        >
          Current price:{" "}
          {spot.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </p>
      </div>
      <ProjectedBadge pnl={projected} pct={pct} left={markerLeft} />
      </div>
    </div>
  );
}
