"use client";

import type { ComponentType, ReactNode } from "react";
import {
  Activity,
  CalendarClock,
  LineChart,
  Scale,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { MetricHint } from "@/components/ui/metric-hint";
import {
  AnimatedCurrency,
  AnimatedNumber,
  AnimatedPercent,
} from "@/components/ui/animated-number";
import {
  useOptionsBookSides,
  useOptionsDailyProfit,
} from "@/components/options/journal/book-profit";
import type { AnalyticsTimeframe } from "@/lib/analytics";
import {
  analyticsPeriodIncludesToday,
  type OptionsJournalSummary,
  type OptionsPositionView,
} from "@/lib/options-journal";
import { formatMarketPrice } from "@/lib/journal-types";
import type { CurrencyCode } from "@/lib/settings";
import { cn, NUMERIC_DISPLAY_CLASS } from "@/lib/utils";

type Tone = "profit" | "loss" | "neutral";

function toneValueClass(tone: Tone) {
  if (tone === "profit") return "text-emerald-700 dark:text-[#00C087]";
  if (tone === "loss") return "text-rose-700 dark:text-[#F05B70]";
  return "text-foreground dark:text-[#E8EDF4]";
}

function toneIconClass(tone: Tone) {
  if (tone === "profit") return "text-emerald-700 dark:text-[#00C087]";
  if (tone === "loss") return "text-rose-700 dark:text-[#F05B70]";
  return "text-sky-700 dark:text-[#4C9AFF]";
}

type Icon = ComponentType<{ className?: string }>;

function StatCard({
  group,
  label,
  hint,
  icon: Icon,
  tone = "neutral",
  children,
  valueClassName,
  footer,
}: {
  group: string;
  label: string;
  hint: string;
  icon: Icon;
  tone?: Tone;
  children: ReactNode;
  valueClassName?: string;
  footer?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-[11px] border border-border bg-card px-3 py-2.5 shadow-none",
        "dark:border-[#252D38] dark:bg-[#141A22]"
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <Icon className={cn("size-4 shrink-0", toneIconClass(tone))} aria-hidden />
        <p className="min-w-0 flex-1 truncate text-[11px] font-medium uppercase leading-none tracking-[0.06em] text-muted-foreground dark:text-[#8993A2]">
          <span className="sr-only">{group}. </span>
          {label}
        </p>
        {footer ? (
          <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground tabular-nums dark:text-[#8993A2]">
            {footer}
          </div>
        ) : null}
        <MetricHint title={label} hint={hint} />
      </div>
      <div
        className={cn(
          "whitespace-nowrap text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums sm:text-[1.875rem]",
          NUMERIC_DISPLAY_CLASS,
          valueClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function OptionsJournalMetrics({
  summary,
  positions,
  currency,
  timeframe,
  customFrom,
  customTo,
}: {
  summary: OptionsJournalSummary;
  positions: OptionsPositionView[];
  currency: CurrencyCode;
  timeframe: AnalyticsTimeframe;
  customFrom?: Date;
  customTo?: Date;
}) {
  const pf =
    summary.profitFactor === Infinity ? "∞" : summary.profitFactor.toFixed(2);
  const {
    profit: totalProfit,
    loss: totalLoss,
    liveProfit,
    liveLoss,
  } = useOptionsBookSides(positions);
  const showLiveDailyProfit = analyticsPeriodIncludesToday({
    timeframe,
    customFrom,
    customTo,
  });
  const liveDailyProfit = useOptionsDailyProfit(positions);
  const dailyProfit = showLiveDailyProfit ? liveDailyProfit : 0;
  const livePnl = totalProfit + totalLoss + liveLoss + liveProfit;
  const totalInvestment = positions.reduce((sum, position) => {
    if (position.status !== "Open") return sum;
    const payoff = position.source.optionsMeta?.payoff;
    const funds = payoff?.fundsNeeded ?? payoff?.marginNeeded ?? 0;
    return sum + (Number.isFinite(funds) && funds > 0 ? funds : 0);
  }, 0);
  const avgWin = summary.avgWin;
  const avgLoss = summary.avgLoss;
  const rewardMultiple =
    avgWin > 0 && avgLoss > 0 ? avgWin / avgLoss : null;
  const dayTone: Tone =
    dailyProfit > 0 ? "profit" : dailyProfit < 0 ? "loss" : "neutral";

  return (
    <section aria-label="Options journal metrics" className="@container flex flex-col gap-2.5">
      <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3 @4xl:grid-cols-6">
      <StatCard
        group="Performance"
        label="Daily Profit"
        hint="Today's session only: option marks vs the prior session close (or vs your entry if you opened today). Not the same as the Profit column, which is total unrealized P&L since entry."
        icon={dayTone === "loss" ? TrendingDown : TrendingUp}
        tone={showLiveDailyProfit ? dayTone : "neutral"}
        valueClassName={
          showLiveDailyProfit ? toneValueClass(dayTone) : "text-muted-foreground"
        }
        footer={
          <>
            <span className={toneValueClass(summary.losingTrades > 0 ? "loss" : "neutral")}>
              <AnimatedNumber
                roll={false}
                value={summary.losingTrades}
                format={(value) => `${Math.round(value)}L`}
              />
            </span>
            <span className={toneValueClass(summary.winningTrades > 0 ? "profit" : "neutral")}>
              <AnimatedNumber
                roll={false}
                value={summary.winningTrades}
                format={(value) => `${Math.round(value)}W`}
              />
            </span>
          </>
        }
      >
        {showLiveDailyProfit ? (
          <AnimatedCurrency roll={false} value={dailyProfit} currency={currency} />
        ) : (
          "—"
        )}
      </StatCard>
      <StatCard
        group="Performance"
        label="Total Profit"
        hint="Sum of profits on closed and assigned positions. Open trades are excluded until they are closed."
        icon={TrendingUp}
        tone={totalProfit > 0 ? "profit" : "neutral"}
        valueClassName={toneValueClass(totalProfit > 0 ? "profit" : "neutral")}
      >
        <AnimatedCurrency roll={false} value={totalProfit} currency={currency} />
      </StatCard>
      <StatCard
        group="Performance"
        label="Total Loss"
        hint="Sum of losses on closed and assigned positions. Open trades are excluded until they are closed."
        icon={TrendingDown}
        tone={totalLoss < 0 ? "loss" : "neutral"}
        valueClassName={toneValueClass(totalLoss < 0 ? "loss" : "neutral")}
      >
        <AnimatedCurrency roll={false} value={totalLoss} currency={currency} />
      </StatCard>
      <StatCard
        group="Performance"
        label="Total P/L Live"
        hint="Total Profit + Total Loss + Total Loss Live + Total Live Profit for this view."
        icon={LineChart}
        tone={livePnl > 0 ? "profit" : livePnl < 0 ? "loss" : "neutral"}
        valueClassName={toneValueClass(
          livePnl > 0 ? "profit" : livePnl < 0 ? "loss" : "neutral"
        )}
      >
        <AnimatedCurrency roll={false} value={livePnl} currency={currency} />
      </StatCard>
      <StatCard
        group="Live positions"
        label="Total Loss Live"
        hint="Sum of open positions currently at a loss, marked at the live option price."
        icon={Activity}
        tone={liveLoss < 0 ? "loss" : "neutral"}
        valueClassName={toneValueClass(liveLoss < 0 ? "loss" : "neutral")}
      >
        <AnimatedCurrency roll={false} value={liveLoss} currency={currency} />
      </StatCard>
      <StatCard
        group="Live positions"
        label="Total Live Profit"
        hint="Sum of open positions currently in profit, marked at the live option price."
        icon={TrendingUp}
        tone={liveProfit > 0 ? "profit" : "neutral"}
        valueClassName={toneValueClass(liveProfit > 0 ? "profit" : "neutral")}
      >
        <AnimatedCurrency roll={false} value={liveProfit} currency={currency} />
      </StatCard>
      </div>

      <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3 @4xl:grid-cols-5">
      <StatCard
        group="Trading statistics"
        label="Win Rate"
        hint="Share of closed and assigned positions with positive P&L."
        icon={Target}
      >
        <AnimatedPercent roll={false} value={summary.winRate} decimals={1} signed={false} />
      </StatCard>
      <StatCard
        group="Trading statistics"
        label="Profit Factor"
        hint="Gross wins divided by gross losses on closed and assigned positions."
        icon={Scale}
      >
        {pf}
      </StatCard>
      <StatCard
        group="Trading statistics"
        label="Avg Risk / Reward"
        hint="Average booked win versus average booked loss on closed and assigned trades, shown as 1 unit of risk to units of reward."
        icon={Scale}
      >
        {rewardMultiple == null ? "—" : `1 : ${rewardMultiple.toFixed(1)}`}
      </StatCard>
      <StatCard
        group="Live positions"
        label="Avg DTE (Open)"
        hint="Average days left until expiry on open positions."
        icon={CalendarClock}
      >
        {summary.avgDte == null ? (
          "—"
        ) : (
          <AnimatedNumber
            roll={false}
            value={summary.avgDte}
            format={(v) => `${Math.round(v)}d`}
          />
        )}
      </StatCard>
      <StatCard
        group="Capital"
        label="Total Investment"
        hint="Sum of Funds Needed across all open positions in this view."
        icon={Wallet}
        tone="neutral"
      >
        <AnimatedNumber
          roll={false}
          value={totalInvestment}
          format={(amount) => formatMarketPrice(amount, currency)}
        />
      </StatCard>
      </div>
    </section>
  );
}
