import { useState } from "react";
import type { OptionsPayoffMetrics } from "@/lib/options-trade-meta";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

const labelClass =
  "text-[11px] font-medium tracking-wide text-muted-foreground";

function formatAmount(value: number) {
  return Math.round(value).toLocaleString("en-IN");
}

function formatSignedAmount(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatAmount(Math.abs(value))}`;
}

function formatPct(value: number) {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}%`;
}

type Tone = "positive" | "negative" | "neutral";

const toneClass: Record<Tone, { tile: string; value: string }> = {
  positive: {
    tile: "bg-emerald-500/10",
    value: "text-emerald-700 dark:text-emerald-400",
  },
  negative: {
    tile: "bg-rose-500/10",
    value: "text-rose-700 dark:text-rose-400",
  },
  neutral: {
    tile: "bg-muted/50",
    value: "text-foreground",
  },
};

function parseFundsAmount(raw: string): number | undefined {
  const trimmed = raw
    .replace(/[,₹$€£\s]/g, "")
    .replace(/−/g, "-")
    .replace(/^\+/, "");
  if (!trimmed || trimmed === "-" || trimmed === ".") return undefined;
  const next = Number(trimmed);
  if (!Number.isFinite(next) || next <= 0) return undefined;
  return Math.round(next * 100) / 100;
}

function FundsNeededTile({
  value,
  onChange,
}: {
  value?: number;
  onChange?: (next: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const display = value != null ? formatAmount(value) : "";

  if (!onChange) {
    return (
      <StatTile
        label="Funds Needed"
        value={value != null ? formatAmount(value) : undefined}
      />
    );
  }

  return (
    <div className={cn("min-w-0 rounded-md px-2.5 py-2", toneClass.neutral.tile)}>
      <label className={labelClass} htmlFor="options-funds-needed">
        Funds Needed
      </label>
      <input
        id="options-funds-needed"
        type="text"
        inputMode="decimal"
        aria-label="Funds needed"
        placeholder="—"
        value={draft ?? display}
        onFocus={(event) => {
          setDraft(value != null ? String(value) : "");
          const input = event.currentTarget;
          requestAnimationFrame(() => input.select());
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          onChange(parseFundsAmount(draft ?? ""));
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
        className={cn(
          "mt-0.5 w-full bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground/60 focus:bg-muted/40",
          NUMERIC_CLASS,
          (draft ?? display) ? toneClass.neutral.value : "text-muted-foreground/60"
        )}
      />
    </div>
  );
}

function StatTile({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value?: string;
  detail?: string;
  tone?: Tone;
}) {
  return (
    <div className={cn("min-w-0 rounded-md px-2.5 py-2", toneClass[tone].tile)}>
      <p className={labelClass}>{label}</p>
      <p
        className={cn(
          "mt-0.5 truncate text-sm font-semibold",
          NUMERIC_CLASS,
          value ? toneClass[tone].value : "text-muted-foreground/60"
        )}
      >
        {value ?? "—"}
        {value && detail ? (
          <span className="ml-1 text-[11px] font-medium opacity-80">
            ({detail})
          </span>
        ) : null}
      </p>
    </div>
  );
}

export function OptionsPayoffSummary({
  payoff,
  columns = 4,
  onFundsNeededChange,
}: {
  payoff: OptionsPayoffMetrics;
  columns?: 2 | 4;
  onFundsNeededChange?: (next: number | undefined) => void;
}) {
  const maxProfit = payoff.maxProfitUnlimited
    ? "Unlimited"
    : payoff.maxProfit != null
      ? formatSignedAmount(Math.abs(payoff.maxProfit))
      : undefined;
  const maxLoss = payoff.maxLossUnlimited
    ? "Unlimited"
    : payoff.maxLoss != null
      ? formatSignedAmount(-Math.abs(payoff.maxLoss))
      : undefined;
  const breakevens = payoff.breakevens?.length
    ? payoff.breakevens.map((value) => formatAmount(value)).join(" / ")
    : undefined;

  const maxProfitTile = (
    <StatTile
      label="Max Profit"
      tone="positive"
      value={maxProfit}
      detail={
        payoff.maxProfitPct != null && !payoff.maxProfitUnlimited
          ? formatPct(Math.abs(payoff.maxProfitPct))
          : undefined
      }
    />
  );
  const maxLossTile = (
    <StatTile
      label="Max Loss"
      tone="negative"
      value={maxLoss}
      detail={
        payoff.maxLossPct != null && !payoff.maxLossUnlimited
          ? formatPct(-Math.abs(payoff.maxLossPct))
          : undefined
      }
    />
  );
  const breakevenTile = (
    <StatTile
      label="Breakeven"
      value={breakevens}
      detail={
        payoff.breakevenPct != null ? formatPct(payoff.breakevenPct) : undefined
      }
    />
  );
  const popTile = (
    <StatTile
      label="POP"
      value={payoff.pop != null ? `${Math.round(payoff.pop)}%` : undefined}
    />
  );
  const riskRewardTile = (
    <StatTile
      label="Risk / Reward"
      value={
        payoff.riskReward != null
          ? `1 : ${Math.round(payoff.riskReward * 100) / 100}`
          : undefined
      }
    />
  );
  const fundsTile = (
    <FundsNeededTile
      value={payoff.fundsNeeded ?? payoff.marginNeeded}
      onChange={onFundsNeededChange}
    />
  );

  if (columns === 2) {
    return (
      <div className="rounded-md border border-border p-3">
        <div className="grid grid-cols-2 gap-2">
          {maxProfitTile}
          {maxLossTile}
          {breakevenTile}
          {popTile}
          {riskRewardTile}
          {fundsTile}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {maxProfitTile}
        {maxLossTile}
        {breakevenTile}
        {popTile}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {riskRewardTile}
        {fundsTile}
      </div>
    </div>
  );
}
