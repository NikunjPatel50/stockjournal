"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useJournalTrades } from "@/components/journal-trades-provider";
import { addDays, format, parseISO } from "date-fns";
import { useOptionMarksRevision } from "@/hooks/use-option-chain-marks";
import { useTradeQuote } from "@/hooks/use-market-quotes";
import type { OptionsPositionView } from "@/lib/options-journal";
import { formatMarketPrice, formatSignedMoney } from "@/lib/journal-types";
import { ExitPlanSimulator } from "@/components/options/options-exit-plan";
import {
  payoffExtremesAt,
  quoteSpread,
  stopSpotsAt,
  targetSpotsAt,
  type ExitPlan,
} from "@/lib/options-exit-plan";
import {
  buildOptionsPlan,
  optionsExitMarksIncomplete,
  optionsLegFillPremiums,
  optionsOpenLegPremiums,
  optionsPositionProfit,
  optionsPositionRoi,
  optionsTradeMargin,
} from "@/lib/options-spread-mark";
import { normalizeListingMarket } from "@/lib/equity-listing-markets";
import { listingMarketMarkAsOf } from "@/lib/listing-market-hours";
import { listedUnderlyingSpot } from "@/lib/option-chain-marks";
import { optionUnderlyingSymbol, sharesPerOptionLot } from "@/lib/nse-fo-lot-size";
import { hasPayoffMetrics } from "@/lib/options-trade-meta";
import { useOptionsDeskSettings } from "@/hooks/use-desk-settings";
import type { CurrencyCode } from "@/lib/settings";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

const labelClass =
  "text-[11px] font-medium tracking-wide text-muted-foreground";

function formatShortDate(value: string | null | undefined) {
  if (!value) return "—";
  try {
    return format(parseISO(value), "d MMM yy");
  } catch {
    return value;
  }
}

function wholeMoney(value: number, currency: CurrencyCode, signed = false) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(value);
}

function FundsNeededInput({
  tradeId,
  value,
  currency,
}: {
  tradeId: string;
  value?: number;
  currency: CurrencyCode;
}) {
  const { setTrades } = useJournalTrades();
  const [draft, setDraft] = useState<string | null>(null);
  const display = value != null ? wholeMoney(Math.abs(value), currency) : "";

  const commit = (raw: string) => {
    const trimmed = raw
      .replace(/[,₹$€£\s]/g, "")
      .replace(/−/g, "-")
      .replace(/^\+/, "");
    const parsed =
      !trimmed || trimmed === "-" || trimmed === "."
        ? undefined
        : Number(trimmed);
    const next =
      parsed != null && Number.isFinite(parsed) && parsed > 0
        ? Math.round(parsed * 100) / 100
        : undefined;
    setTrades((prev) =>
      prev.map((trade) => {
        if (trade.id !== tradeId || !trade.optionsMeta) return trade;
        const payoff = { ...trade.optionsMeta.payoff };
        if (next == null) {
          delete payoff.fundsNeeded;
          delete payoff.marginNeeded;
        } else {
          payoff.fundsNeeded = next;
          payoff.marginNeeded = next;
        }
        return {
          ...trade,
          optionsMeta: {
            ...trade.optionsMeta,
            payoff: hasPayoffMetrics(payoff) ? payoff : undefined,
          },
        };
      })
    );
  };

  return (
    <input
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
        commit(draft ?? "");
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
      className="w-full bg-transparent text-lg font-semibold outline-none placeholder:text-muted-foreground/60 focus:bg-muted/40"
    />
  );
}

function PlanLine({
  label,
  sub,
  children,
}: {
  label: string;
  sub?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center bg-card px-2 py-2.5">
      <p className="text-[11px] font-medium uppercase leading-tight tracking-wide text-muted-foreground">
        {label}
      </p>
      <div
        className={cn(
          "mt-1 whitespace-nowrap text-lg font-semibold text-foreground",
          NUMERIC_CLASS
        )}
      >
        {children}
      </div>
      {sub != null ? (
        <p className={cn("mt-0.5 whitespace-nowrap text-xs text-muted-foreground", NUMERIC_CLASS)}>
          {sub}
        </p>
      ) : null}
    </div>
  );
}

function ordinal(day: number) {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][day % 10] ?? "th";
}

function formatQty(value: number) {
  return value.toLocaleString("en-IN");
}

function formatAvg(value: number) {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatPnl(value: number) {
  const rounded = Math.round(value);
  if (rounded === 0) return "0";
  return `${rounded > 0 ? "+" : "-"}${Math.abs(rounded).toLocaleString("en-IN")}`;
}

function pnlClass(value: number | null) {
  if (value == null || Math.round(value) === 0) return "text-foreground";
  return value > 0
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-rose-600 dark:text-rose-400";
}

const TH =
  "px-3 py-2.5 text-xs font-normal text-muted-foreground whitespace-nowrap";
const TD = cn("px-3 py-3 text-sm whitespace-nowrap", NUMERIC_CLASS);

function LegsTable({
  position,
  sharesPerLot,
  net,
  money,
  livePremiums,
  liveFills,
  livePnl,
}: {
  position: OptionsPositionView;
  sharesPerLot: number;
  net: number | null;
  money: (value: number) => string;
  /** Mark of each open leg. Closed legs use their exit premium. */
  livePremiums: number[] | null;
  liveFills: number[] | null;
  /** Open-position P&L on the same basis as the Profit column. */
  livePnl: number | null;
}) {
  const open = position.status === "Open";
  const rows = position.legs.map((leg, index) => {
    const short = leg.side === "Short";
    const lots = leg.quantity;
    const shares =
      leg.type === "Stock" ? lots : lots * (sharesPerLot > 0 ? sharesPerLot : 1);
    const ltp = livePremiums?.[index] ?? (open ? null : leg.exitPremium);
    const fill = liveFills?.[index] ?? leg.premium;
    const recoveredLong =
      short && Math.abs(fill - leg.premium) > 1 && fill > 0;
    const pnl =
      ltp != null
        ? (ltp - fill) * shares * (recoveredLong ? 1 : short ? -1 : 1)
        : null;
    return { leg, short, lots, shares, ltp, fill, pnl };
  });
  const summed = rows.every((row) => row.pnl != null)
    ? rows.reduce((sum, row) => sum + (row.pnl ?? 0), 0)
    : null;
  const rowsAgree =
    livePnl == null || summed == null || Math.abs(summed - livePnl) < 0.5;
  const total = livePnl != null ? livePnl : summed;

  const instrument = (leg: OptionsPositionView["legs"][number]) => {
    if (leg.type === "Stock") return <span>{position.underlying}</span>;
    let day: ReactNode = null;
    if (leg.expiry) {
      try {
        const date = parseISO(leg.expiry);
        const d = date.getDate();
        day = (
          <>
            {d}
            <sup className="text-[0.65em]">{ordinal(d)}</sup>{" "}
            {format(date, "MMM")}{" "}
          </>
        );
      } catch {
        day = null;
      }
    }
    return (
      <span>
        {day}
        {leg.strike ?? "—"} {leg.type === "Call" ? "CE" : "PE"}
      </span>
    );
  };

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left">
          <thead className="border-b border-border">
            <tr>
              <th className={TH}>Instrument</th>
              <th className={cn(TH, "text-right")}>Qty</th>
              <th className={cn(TH, "text-right")}>Lot Size</th>
              <th className={cn(TH, "text-right")}>Avg</th>
              <th className={cn(TH, "text-right")}>LTP</th>
              <th className={cn(TH, "text-right")}>Total P&L</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ leg, short, lots, ltp, fill, pnl }) => {
              const shownPnl = rowsAgree ? pnl : null;
              return (
              <tr
                key={leg.id}
                className="border-b border-border/60 last:border-b-0 hover:bg-muted/20"
              >
                <td className={cn(TD, "font-sans")}>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "inline-flex size-5 items-center justify-center rounded text-[10px] font-semibold",
                        short
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      )}
                    >
                      {short ? "S" : "B"}
                    </span>
                    <span className="text-foreground">{instrument(leg)}</span>
                  </div>
                </td>
                <td className={cn(TD, "text-right text-foreground")}>
                  {formatQty(short ? -lots : lots)}
                </td>
                <td className={cn(TD, "text-right text-foreground")}>
                  {leg.type === "Stock" ? "—" : formatQty(sharesPerLot)}
                </td>
                <td className={cn(TD, "text-right text-foreground")}>
                  {formatAvg(fill)}
                </td>
                <td className={cn(TD, "text-right text-foreground")}>
                  {ltp != null ? formatAvg(ltp) : "—"}
                </td>
                <td className={cn(TD, "text-right", pnlClass(shownPnl))}>
                  {shownPnl != null ? formatPnl(shownPnl) : "—"}
                </td>
              </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-border bg-muted/20">
            <tr>
              <td className={cn(TD, "font-sans text-xs text-muted-foreground")}>
                {net != null
                  ? `Net ${net >= 0 ? "credit" : "debit"} ${money(Math.abs(net))}`
                  : null}
              </td>
              <td colSpan={4} />
              <td className={cn(TD, "text-right font-semibold", pnlClass(total))}>
                {total != null ? formatPnl(total) : "—"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function formatLevel(value: number) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

/** Underlying prices where the expiry payoff equals `targetPerShare`. */
function pricesAtExpiryPnl(plan: ExitPlan, targetPerShare: number) {
  const expiry = parseISO(plan.expiry.slice(0, 10));
  expiry.setHours(15, 30, 0, 0);
  const strikes = plan.quotes.map((leg) => leg.strike).filter((strike) => strike > 0);
  const anchor = plan.spot > 0 ? plan.spot : strikes[0];
  if (!(anchor > 0)) return [];
  const low = Math.min(anchor * 0.4, ...(strikes.length ? strikes : [anchor]));
  const high = Math.max(anchor * 1.6, ...(strikes.length ? strikes : [anchor]));
  const steps = 180;
  const gap = (spot: number) => quoteSpread(plan, spot, expiry).pnl - targetPerShare;
  let prevSpot = low;
  let prevGap = gap(low);
  const hits: number[] = [];
  for (let index = 1; index <= steps; index += 1) {
    const nextSpot = low + ((high - low) * index) / steps;
    const nextGap = gap(nextSpot);
    const crossed =
      prevGap === 0 || (prevGap < 0 && nextGap > 0) || (prevGap > 0 && nextGap < 0);
    if (crossed) {
      let left = prevSpot;
      let right = nextSpot;
      let leftGap = prevGap;
      for (let step = 0; step < 28; step += 1) {
        const mid = (left + right) / 2;
        const midGap = gap(mid);
        if ((leftGap < 0 && midGap < 0) || (leftGap > 0 && midGap > 0)) {
          left = mid;
          leftGap = midGap;
        } else {
          right = mid;
        }
      }
      const price = (left + right) / 2;
      if (hits.every((hit) => Math.abs(hit - price) > anchor * 0.0015)) hits.push(price);
    }
    prevSpot = nextSpot;
    prevGap = nextGap;
  }
  return hits.sort((left, right) => left - right);
}

function scenarioInstant(plan: ExitPlan, dayOffset: number) {
  const days = Math.min(plan.daysLeft, Math.max(0, dayOffset));
  const when = addDays(parseISO(plan.asOf), days);
  when.setHours(15, 30, 0, 0);
  return when;
}

function ExitTargetCard({
  position,
  spot,
  price,
  currency,
  onScenario,
}: {
  position: OptionsPositionView;
  spot: number;
  price: number | null;
  currency: CurrencyCode;
  onScenario?: (
    next: { maxProfit: number; maxLoss: number } | null
  ) => void;
}) {
  const [simPrice, setSimPrice] = useState<number | null>(null);
  const [dayOffset, setDayOffset] = useState(0);
  const filtering = simPrice != null || dayOffset !== 0;
  const guidance = useMemo(() => {
    const model = buildOptionsPlan(position.source, spot);
    if (!model) return null;
    const scale = (model.multiplier ?? 1) * model.contracts;
    const payoff = position.source.optionsMeta?.payoff;
    const bookProfit =
      payoff?.maxProfit != null && !payoff.maxProfitUnlimited
        ? Math.abs(payoff.maxProfit)
        : model.maxProfit != null
          ? Math.abs(model.maxProfit) * scale
          : null;
    const bookLoss =
      payoff?.maxLoss != null && !payoff.maxLossUnlimited
        ? Math.abs(payoff.maxLoss)
        : model.maxLoss != null
          ? Math.abs(model.maxLoss) * scale
          : null;
    const at = filtering
      ? scenarioInstant(model, dayOffset)
      : listingMarketMarkAsOf(
          normalizeListingMarket(position.source.listingMarket ?? "IN_NSE")
        );
    const shown = filtering ? (simPrice ?? spot) : spot;
    const extremes = filtering ? payoffExtremesAt(model, at) : null;
    const pnlPerShare = filtering ? quoteSpread(model, shown, at).pnl : null;
    const maxProfit =
      extremes?.maxProfit != null && pnlPerShare != null
        ? Math.max(0, extremes.maxProfit - pnlPerShare) * scale
        : bookProfit;
    const maxLoss =
      extremes?.maxLoss != null && pnlPerShare != null
        ? Math.max(0, extremes.maxLoss + pnlPerShare) * scale
        : bookLoss;
    const profitPerShare =
      extremes?.maxProfit ??
      (bookProfit != null && scale > 0 ? bookProfit / scale : null);
    const lossPerShare =
      extremes?.maxLoss ??
      (bookLoss != null && scale > 0 ? bookLoss / scale : null);
    const planned =
      buildOptionsPlan(position.source, spot, {
        profitTargetPct:
          model.maxProfit != null && model.maxProfit > 0 && profitPerShare != null
            ? (profitPerShare / model.maxProfit) * 100
            : 100,
        ...(model.kind === "credit" && lossPerShare != null && model.premium > 0
          ? { lossMultiple: lossPerShare / model.premium }
          : {}),
        ...(model.kind === "debit" && lossPerShare != null && model.premium > 0
          ? { debitStopPct: (lossPerShare / model.premium) * 100 }
          : {}),
      }) ?? model;
    const tuned: ExitPlan =
      extremes?.maxProfit != null || extremes?.maxLoss != null
        ? {
            ...planned,
            profitTargetPnl: extremes.maxProfit ?? planned.profitTargetPnl,
            lossBudget: extremes.maxLoss ?? planned.lossBudget,
          }
        : planned;
    return {
      model: planned,
      maxProfit,
      maxLoss,
      fullProfit:
        extremes?.maxProfit != null ? extremes.maxProfit * scale : bookProfit,
      fullLoss: extremes?.maxLoss != null ? extremes.maxLoss * scale : bookLoss,
      shown,
      scenarioPnl: pnlPerShare != null ? pnlPerShare * scale : null,
      exit:
        lossPerShare != null
          ? stopSpotsAt(tuned, shown, at)
          : { breached: false as const, below: undefined, above: undefined },
      target:
        profitPerShare != null
          ? targetSpotsAt(tuned, shown, at)
          : { reached: false as const, below: undefined, above: undefined },
    };
  }, [position.source, spot, filtering, simPrice, dayOffset]);

  useEffect(() => {
    if (!filtering || guidance?.maxProfit == null || guidance.maxLoss == null) {
      onScenario?.(null);
      return;
    }
    onScenario?.({
      maxProfit: guidance.maxProfit,
      maxLoss: guidance.maxLoss,
    });
  }, [filtering, guidance?.maxProfit, guidance?.maxLoss, onScenario]);

  if (!guidance) return null;
  const { model, exit, target, maxProfit, maxLoss, shown, scenarioPnl } =
    guidance;
  const loss = maxLoss != null ? Math.round(-maxLoss) : 0;
  const profit = maxProfit != null ? Math.round(maxProfit) : 0;
  const symbol = position.underlying;
  const markSpot = position.status === "Open" ? spot : null;
  const liveProfit =
    scenarioPnl != null ? scenarioPnl : optionsPositionProfit(position.source, markSpot);
  const pnl = liveProfit ?? 0;
  const basis = Math.abs(model.entryNet) * (model.multiplier ?? 1) * model.contracts;
  const displayPrice = scenarioPnl != null ? shown : price;
  const roi =
    scenarioPnl != null
      ? basis > 0
        ? Math.round((scenarioPnl / basis) * 10000) / 100
        : 0
      : optionsPositionRoi(position.source, markSpot);
  const inProfit = liveProfit != null && pnl > 0;
  const margin = optionsTradeMargin(position.source);
  const ofMargin = (amount: number) =>
    margin > 0
      ? Math.min(100, Math.max(0, Math.round((amount / margin) * 100)))
      : 0;
  const targetPct = pnl > 0 ? ofMargin(pnl) : 0;
  const exitPct = pnl < 0 ? ofMargin(-pnl) : 0;

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="grid md:grid-cols-3 md:divide-x md:divide-border">
        <div className="px-4 py-2.5 text-center">
          <p className={labelClass}>You can lose</p>
          <p
            className={cn(
              "mt-0.5 text-xl font-semibold tracking-tight",
              NUMERIC_CLASS,
              loss < 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"
            )}
          >
            {exit.breached ? "Exit now" : loss < 0 ? formatSignedMoney(loss, currency) : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {exit.breached ? "Max loss is hit" : `${exitPct}% of margin`}
          </p>
        </div>

        <div
          className={cn(
            "border-t border-border px-4 py-2.5 text-center md:border-t-0",
            pnl > 0 && "bg-emerald-500/15"
          )}
        >
          <p className={labelClass}>Right now</p>
          <p
            className={cn(
              "mt-0.5 text-xl font-semibold tracking-tight",
              NUMERIC_CLASS,
              pnl > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : pnl < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-foreground"
            )}
          >
            {formatSignedMoney(pnl, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {symbol}
            {displayPrice != null ? ` at ${formatLevel(displayPrice)}` : ""}
            {` · ${roi > 0 ? "+" : ""}${roi.toFixed(1)}%`}
          </p>
        </div>

        <div
          className={cn(
            "border-t border-border px-4 py-2.5 text-center md:border-t-0",
            inProfit && "bg-emerald-500/10"
          )}
        >
          <p className={labelClass}>You can make</p>
          <p
            className={cn(
              "mt-0.5 text-xl font-semibold tracking-tight",
              NUMERIC_CLASS,
              profit > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
            )}
          >
            {target.reached ? "Take profit" : profit > 0 ? formatSignedMoney(profit, currency) : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {target.reached ? "Max profit is hit" : `${targetPct}% of margin`}
          </p>
        </div>
      </div>
      <div className="border-t border-border">
        <ExitPlanSimulator
          plan={model}
          symbol={symbol}
          price={simPrice}
          dayOffset={dayOffset}
          projectedPnl={pnl}
          projectedPct={roi}
          onPriceChange={setSimPrice}
          onDayOffsetChange={setDayOffset}
          compact
        />
      </div>
    </div>
  );
}

export function OptionsPositionDetail({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const { showPopInDetail } = useOptionsDeskSettings();
  const quote = useTradeQuote(position.source, currency);
  const optionMarksRevision = useOptionMarksRevision();
  const rematchMarks =
    position.status === "Open" ||
    optionsExitMarksIncomplete(position.source);
  const spot = rematchMarks
    ? listedUnderlyingSpot(position.underlying, quote?.price)
    : null;
  const planSpot =
    spot ??
    (position.source.optionsMeta?.spotAtEntry != null &&
    position.source.optionsMeta.spotAtEntry > 0
      ? position.source.optionsMeta.spotAtEntry
      : null);
  const livePremiums = useMemo(
    () => optionsOpenLegPremiums(position.source, spot),
    [position.source, spot, optionMarksRevision]
  );
  const liveFills = useMemo(
    () => optionsLegFillPremiums(position.source, livePremiums),
    [position.source, livePremiums, optionMarksRevision]
  );
  const meta = position.source.optionsMeta;
  const plan = meta?.exitPlan;
  const [scenario, setScenario] = useState<{
    maxProfit: number;
    maxLoss: number;
  } | null>(null);
  const onScenario = useCallback(
    (next: { maxProfit: number; maxLoss: number } | null) => {
      setScenario((current) => {
        if (current == null && next == null) return current;
        if (
          current &&
          next &&
          current.maxProfit === next.maxProfit &&
          current.maxLoss === next.maxLoss
        ) {
          return current;
        }
        return next;
      });
    },
    []
  );
  const money = (value: number) => formatMarketPrice(value, currency);
  const sharesPerLot = meta
    ? sharesPerOptionLot(
        optionUnderlyingSymbol(position.underlying, {
          spot: planSpot,
          strikes: position.legs.map((leg) => leg.strike ?? 0),
        }),
        position.source.listingMarket ?? "IN_NSE"
      ) || 1
    : 1;

  const optionLegs = position.legs.filter((leg) => leg.type !== "Stock");
  const net = optionLegs.reduce(
    (sum, leg) =>
      sum +
      (leg.side === "Short" ? 1 : -1) *
        leg.premium *
        leg.quantity *
        sharesPerLot,
    0
  );

  const onePercent = useMemo(() => {
    if (planSpot == null || !(planSpot > 0)) return null;
    const model = buildOptionsPlan(position.source, planSpot);
    if (!model) return null;
    const scale = (model.multiplier ?? 1) * Math.max(1, model.contracts);
    const at = listingMarketMarkAsOf(
      normalizeListingMarket(position.source.listingMarket ?? "IN_NSE")
    );
    const sides = [0.99, 1.01].map((factor) => {
      const price = planSpot * factor;
      return {
        price,
        pnl: quoteSpread(model, price, at).pnl * scale,
        down: factor < 1,
      };
    });
    const saved = position.source.optionsMeta?.payoff;
    const maxProfit =
      saved?.maxProfit != null && !saved.maxProfitUnlimited
        ? Math.abs(saved.maxProfit)
        : model.maxProfit != null
          ? Math.abs(model.maxProfit) * scale
          : null;
    const half =
      maxProfit != null && maxProfit > 0
        ? {
            amount: maxProfit / 2,
            prices: pricesAtExpiryPnl(model, maxProfit / 2 / scale),
          }
        : null;
    return { sides, half };
  }, [planSpot, position.source]);

  const spotLevel = (value: number) =>
    value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const stockStop = [
    plan?.underlyingStopBelow != null
      ? `below ${spotLevel(plan.underlyingStopBelow)}`
      : null,
    plan?.underlyingStopAbove != null
      ? `above ${spotLevel(plan.underlyingStopAbove)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const payoff = meta?.payoff;
  const maxProfit = scenario
    ? scenario.maxProfit
    : payoff?.maxProfit != null && !payoff.maxProfitUnlimited
      ? Math.abs(payoff.maxProfit)
      : null;
  const maxLoss = scenario
    ? scenario.maxLoss
    : payoff?.maxLoss != null && !payoff.maxLossUnlimited
      ? Math.abs(payoff.maxLoss)
      : null;
  const showOutcomes =
    payoff?.maxProfitUnlimited ||
    payoff?.maxLossUnlimited ||
    maxProfit != null ||
    maxLoss != null;
  const hasChart = planSpot != null && planSpot > 0;
  return (
    <div className="min-w-0 space-y-3">
      <LegsTable
        position={position}
        sharesPerLot={sharesPerLot}
        net={optionLegs.length ? net : null}
        money={money}
        livePremiums={livePremiums}
        liveFills={liveFills}
        livePnl={
          rematchMarks
            ? optionsPositionProfit(position.source, spot)
            : null
        }
      />

      <div
        className={cn(
          "grid items-stretch gap-3",
          hasChart && "lg:grid-cols-[minmax(0,1.2fr)_minmax(26rem,1fr)]"
        )}
      >
      {hasChart && planSpot != null ? (
        <ExitTargetCard
          position={position}
          spot={planSpot}
          price={position.status === "Open" ? spot : planSpot}
          currency={currency}
          onScenario={onScenario}
        />
      ) : null}
      <div
        className={cn(
          "grid auto-rows-fr grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4",
          "[&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1"
        )}
      >
            {showOutcomes && !hasChart ? (
              <>
                <PlanLine label="You can make">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {payoff?.maxProfitUnlimited && !scenario
                      ? "Unlimited"
                      : maxProfit != null
                        ? wholeMoney(maxProfit, currency, true)
                        : "—"}
                  </span>
                </PlanLine>
                <PlanLine label="You can lose">
                  <span className="text-rose-600 dark:text-rose-400">
                    {payoff?.maxLossUnlimited && !scenario
                      ? "Unlimited"
                      : maxLoss != null
                        ? wholeMoney(-maxLoss, currency, true)
                        : "—"}
                  </span>
                </PlanLine>
              </>
            ) : null}
            {payoff?.breakevens?.length ? (
              <PlanLine
                label="Breakeven"
                sub={
                  payoff.breakevenPct != null
                    ? `${payoff.breakevenPct > 0 ? "+" : payoff.breakevenPct < 0 ? "−" : ""}${Math.abs(
                        Math.round(payoff.breakevenPct * 10) / 10
                      )}% from entry`
                    : undefined
                }
              >
                {payoff.breakevens
                  .map((value) => Math.round(value).toLocaleString("en-IN"))
                  .join(" / ")}
              </PlanLine>
            ) : null}
            {showPopInDetail && payoff?.pop != null ? (
              <PlanLine label="Chance of profit">{Math.round(payoff.pop)}%</PlanLine>
            ) : null}
            {payoff?.riskReward != null ? (
              <PlanLine label="Risk / reward">
                1 : {Math.round(payoff.riskReward * 100) / 100}
              </PlanLine>
            ) : null}
            {onePercent?.sides.map((side) => (
              <PlanLine
                key={side.down ? "down" : "up"}
                label={side.down ? "If down 1%" : "If up 1%"}
                sub={`at ${spotLevel(side.price)}`}
              >
                <span className={pnlClass(side.pnl)}>
                  {formatSignedMoney(side.pnl, currency)}
                </span>
              </PlanLine>
            ))}
            {onePercent?.half ? (
              <PlanLine
                label="50% of max profit"
                sub={
                  onePercent.half.prices.length
                    ? `at ${onePercent.half.prices.map((price) => spotLevel(price)).join(" / ")}`
                    : "at —"
                }
              >
                <span className="text-emerald-600 dark:text-emerald-400">
                  {formatSignedMoney(onePercent.half.amount, currency)}
                </span>
              </PlanLine>
            ) : null}
            <PlanLine label="Funds needed">
              <FundsNeededInput
                tradeId={position.source.id}
                value={payoff?.fundsNeeded ?? payoff?.marginNeeded}
                currency={currency}
              />
            </PlanLine>
            {spot != null || meta?.spotAtEntry != null ? (
              <PlanLine
                label={spot != null ? "Current price" : "Spot at entry"}
                sub={
                  spot != null && meta?.spotAtEntry != null
                    ? `Entry ${spotLevel(meta.spotAtEntry)}`
                    : undefined
                }
              >
                {spotLevel(spot ?? meta!.spotAtEntry!)}
              </PlanLine>
            ) : null}
            {position.expiry ? (
              <PlanLine label="Expiry">{formatShortDate(position.expiry)}</PlanLine>
            ) : null}
            {stockStop ? <PlanLine label="Stock stop">{stockStop}</PlanLine> : null}
      </div>
      </div>

        {position.tags.length || position.notes ? (
          <div className="space-y-2.5 rounded-md border border-border p-3">
            {position.tags.length ? (
              <div className="flex flex-wrap gap-1.5">
                {position.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-foreground/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
            {position.notes ? (
              <div>
                <p className={labelClass}>Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                  {position.notes}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
    </div>
  );
}
