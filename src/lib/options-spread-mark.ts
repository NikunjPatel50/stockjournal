import { outcomeFromPnl, type JournalTrade } from "@/lib/journal-types";
import {
  normalizeListingMarket,
  type ListingMarketId,
} from "@/lib/equity-listing-markets";
import { entryDayKey } from "@/lib/journal-entry-date";
import {
  isListingMarketNonTradingDay,
  isListingMarketOpen,
  isListingMarketTradingSessionYmd,
  lastClosedTradingSessionYmd,
  listingMarketMarkAsOf,
  todayYmdForListingMarket,
} from "@/lib/listing-market-hours";
import {
  alignExpiryToEntry,
  optionsBookedPnl,
  type OptionsPositionView,
} from "@/lib/options-journal";
import {
  optionUnderlyingSymbol,
  optionsLotCount,
  sharesPerOptionLot,
} from "@/lib/nse-fo-lot-size";
import {
  getFreshOptionLegLtp,
  getOptionLegClose,
  getOptionLegLtp,
  getOptionUnderlyingLtp,
  optionLegMarkKey,
} from "@/lib/option-chain-marks";
import { normalizeEquityTicker } from "@/lib/ticker-normalize";
import type { OptionsLegMeta } from "@/lib/options-trade-meta";
import { reconcileVerticalLegStrikes } from "@/lib/options-vertical-strikes";
import {
  buildExitPlan,
  DEFAULT_EXIT_PLAN_SETTINGS,
  quoteLegPrices,
  quoteSpread,
  type ExitPlan,
  type ExitPlanSettings,
} from "@/lib/options-exit-plan";

function localIsoDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function exitPlanSettings(trade: JournalTrade) {
  const plan = trade.optionsMeta?.exitPlan;
  return plan
    ? {
        lossMultiple: plan.lossMultiple,
        debitStopPct: plan.debitStopPct,
        profitTargetPct: plan.profitTargetPct,
      }
    : DEFAULT_EXIT_PLAN_SETTINGS;
}

function preparedLegs(trade: JournalTrade): OptionsLegMeta[] {
  const legs = trade.optionsMeta?.legs ?? [];
  if (!legs.length) return [];
  const notBefore =
    (trade.status ?? "Closed") === "Active" ? localIsoDate() : undefined;
  const lot = lotMultiplier(trade) ?? 1;
  const adjusted = legs.map((leg) => ({
    ...leg,
    quantity: optionsLotCount(leg.quantity, lot),
    expiry: leg.expiry
      ? alignExpiryToEntry(leg.expiry, trade.entryDate, notBefore)
      : leg.expiry,
  }));
  return reconcileVerticalLegStrikes(trade, adjusted, lot);
}

function markAsOf(trade: JournalTrade) {
  return listingMarketMarkAsOf(
    normalizeListingMarket(trade.listingMarket ?? "IN_NSE")
  );
}

function markSymbol(trade: JournalTrade) {
  return optionUnderlyingSymbol(trade.ticker, {
    spot: trade.optionsMeta?.spotAtEntry,
    strikes: (trade.optionsMeta?.legs ?? []).map((leg) => leg.strike),
  });
}

function lotMultiplier(trade: JournalTrade) {
  const shares = sharesPerOptionLot(
    markSymbol(trade),
    normalizeListingMarket(trade.listingMarket ?? "IN_NSE")
  );
  return shares != null && shares > 0 ? shares : undefined;
}

export function optionsSharesScale(trade: JournalTrade) {
  return sharesScale(trade);
}

function contractCount(trade: JournalTrade) {
  return Math.max(1, optionsLotCount(trade.quantity, lotMultiplier(trade) ?? 1));
}

function sharesScale(trade: JournalTrade) {
  return (lotMultiplier(trade) ?? 1) * contractCount(trade);
}

function pnlFromMarks(
  trade: JournalTrade,
  entryMark: number,
  exitMark: number
) {
  const isCredit = trade.direction === "Short";
  const perShare = isCredit ? entryMark - exitMark : exitMark - entryMark;
  return Math.round(perShare * sharesScale(trade) * 100) / 100;
}

export function buildOptionsPlan(
  trade: JournalTrade,
  spot: number,
  settings?: Partial<ExitPlanSettings>
) {
  return buildPlan(trade, spot, settings);
}

export type PositionGreeks = {
  /** ₹ change for a 1-point move in the underlying. */
  delta: number;
  /** ₹ P&L for a 1% move in the underlying. */
  delta1Pct: number;
  /** ₹ convexity P&L for a 1% move (either direction). */
  gamma1Pct: number;
  /** ₹ P&L from one calendar day passing. */
  theta: number;
  /** ₹ P&L for a 1 vol-point rise in implied volatility. */
  vega: number;
};

/** Position Greeks by finite difference on the Black-Scholes spread model. */
export function planGreeks(
  plan: ExitPlan,
  spot: number,
  at = new Date()
): PositionGreeks {
  const scale = (plan.multiplier ?? 1) * plan.contracts;
  const pnl = (s: number, when = at, p = plan) => quoteSpread(p, s, when).pnl;
  const h = Math.max(spot * 0.005, 0.01);
  const mid = pnl(spot);
  const up = pnl(spot + h);
  const down = pnl(spot - h);
  const delta = ((up - down) / (2 * h)) * scale;
  const gamma = ((up - 2 * mid + down) / (h * h)) * scale;
  const tomorrow = new Date(at.getTime() + 86_400_000);
  const bumped: ExitPlan = {
    ...plan,
    quotes: plan.quotes.map((leg) => ({ ...leg, iv: leg.iv + 0.01 })),
  };
  const move = spot * 0.01;
  return {
    delta,
    delta1Pct: delta * move,
    gamma1Pct: 0.5 * gamma * move * move,
    theta: (pnl(spot, tomorrow) - mid) * scale,
    vega: (pnl(spot, at, bumped) - mid) * scale,
  };
}

function buildPlan(
  trade: JournalTrade,
  spot: number,
  settings?: Partial<ExitPlanSettings>
) {
  const legs = preparedLegs(trade);
  if (!legs.length || !(spot > 0)) return null;
  return buildExitPlan({
    legs,
    contracts: contractCount(trade),
    entryDate: trade.entryDate,
    spot,
    listingMarket: normalizeListingMarket(trade.listingMarket ?? "IN_NSE"),
    settings: { ...exitPlanSettings(trade), ...settings },
    multiplier: lotMultiplier(trade),
  });
}

function usesExchangeOptionMarks(trade: JournalTrade): boolean {
  const market = normalizeListingMarket(trade.listingMarket ?? "IN_NSE");
  if (market !== "IN_NSE" && market !== "IN_BSE") return false;
  return preparedLegs(trade).length > 0;
}

function premiumNear(left: number, right: number, slack = 0.51) {
  return Math.abs(left - right) <= slack;
}

/** One vertical leg was marked to market, the other was left at its entry premium. */
export function optionsExitMarksIncomplete(trade: JournalTrade) {
  const legs = trade.optionsMeta?.legs ?? [];
  if (legs.length < 2) return false;
  let unmarked = 0;
  let marked = 0;
  for (const leg of legs) {
    const exit = leg.exitPremium;
    if (!(exit > 0) || premiumNear(exit, leg.entryPremium)) unmarked += 1;
    else marked += 1;
  }
  return unmarked > 0 && marked > 0;
}

function usesLiveLegMarks(trade: JournalTrade) {
  if ((trade.status ?? "Closed") === "Active") return true;
  return optionsExitMarksIncomplete(trade);
}

function legLtpForPnl(
  trade: JournalTrade,
  leg: { expiry: string; strike: number; optionType: "Call" | "Put" }
): number | null {
  const symbol = markSymbol(trade);
  const market = normalizeListingMarket(trade.listingMarket ?? "IN_NSE");
  if (isListingMarketOpen(market)) {
    return getFreshOptionLegLtp(symbol, leg.expiry, leg.strike, leg.optionType);
  }
  return getOptionLegLtp(symbol, leg.expiry, leg.strike, leg.optionType);
}

/**
 * Screenshot/OCR often stores the short's live LTP as its average. When that
 * matches the chain print but yesterday's close does not, the close is the fill.
 */
function recoveredEntryPremium(
  trade: JournalTrade,
  leg: OptionsLegMeta,
  ltp: number
) {
  if (!leg.expiry || !(leg.strike > 0) || !premiumNear(leg.entryPremium, ltp)) {
    return leg.entryPremium;
  }
  const close = getOptionLegClose(
    markSymbol(trade),
    leg.expiry,
    leg.strike,
    leg.optionType
  );
  if (close == null || !(close > 0) || premiumNear(close, ltp, 1)) {
    return leg.entryPremium;
  }
  return close;
}

function verticalLegPnlSign(
  legs: OptionsLegMeta[],
  index: number,
  fill: number,
  ltp: number
) {
  const leg = legs[index];
  const long = legs.find((row) => row.side === "Long");
  const recovered =
    premiumNear(leg.entryPremium, ltp) && Math.abs(fill - leg.entryPremium) > 1;
  if (recovered && long && fill > long.entryPremium + 1) return 1;
  return leg.side === "Short" ? -1 : 1;
}

/** Exchange last price of each live (or incompletely closed) leg. */
function chainPremiums(trade: JournalTrade): number[] | null {
  if (!usesLiveLegMarks(trade)) return null;
  const legs = preparedLegs(trade);
  if (!legs.length) return null;
  const premiums: number[] = [];
  for (const leg of legs) {
    if (!leg.expiry || !(leg.strike > 0)) return null;
    const ltp = legLtpForPnl(trade, leg);
    if (ltp == null) return null;
    premiums.push(ltp);
  }
  return premiums;
}

function verticalSpot(trade: JournalTrade, spot: number | null) {
  if (spot != null && spot > 0) return spot;
  const chain = getOptionUnderlyingLtp(markSymbol(trade));
  if (chain != null && chain > 0) return chain;
  const atEntry = trade.optionsMeta?.spotAtEntry;
  return atEntry != null && atEntry > 0 ? atEntry : null;
}

/** Puts/calls priced far below intrinsic are the wrong contract, not a broker mark. */
function chainMarksPlausible(
  trade: JournalTrade,
  premiums: number[],
  spot: number | null
) {
  const underlying = verticalSpot(trade, spot);
  if (underlying == null) return true;
  const legs = preparedLegs(trade);
  if (premiums.length < legs.length) return false;
  return legs.every((leg, index) => {
    const ltp = premiums[index];
    if (!(ltp > 0)) return false;
    const intrinsic =
      leg.optionType === "Put"
        ? Math.max(0, leg.strike - underlying)
        : Math.max(0, underlying - leg.strike);
    if (intrinsic <= 1) return true;
    return ltp + 0.05 >= intrinsic * 0.4;
  });
}

/**
 * Cash the broker payoff says changed hands at entry.
 * Positive is a credit received. For a credit spread that equals max profit;
 * for a debit spread it is the premium paid, which equals max loss.
 */
function brokerEntryCash(trade: JournalTrade): number | null {
  const payoff = trade.optionsMeta?.payoff;
  if (!payoff) return null;
  if (trade.direction === "Short") {
    if (
      payoff.maxProfitUnlimited ||
      payoff.maxProfit == null ||
      !(payoff.maxProfit > 0)
    ) {
      return null;
    }
    return Math.abs(payoff.maxProfit);
  }
  if (
    payoff.maxLossUnlimited ||
    payoff.maxLoss == null ||
    !(Math.abs(payoff.maxLoss) > 0)
  ) {
    return null;
  }
  return -Math.abs(payoff.maxLoss);
}

/** Cash received if every leg were closed at these premiums. Long is a sale, short is a buyback. */
function signedCloseCash(trade: JournalTrade, premiums: number[]) {
  const legs = preparedLegs(trade);
  const lot = lotMultiplier(trade) ?? 1;
  return legs.reduce((sum, leg, index) => {
    const premium = premiums[index];
    if (premium == null || !Number.isFinite(premium)) return sum;
    const sign = leg.side === "Short" ? -1 : 1;
    return sum + sign * premium * leg.quantity * lot;
  }, 0);
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Defined two-leg vertical: max profit and max loss from strikes, entry
 * premiums, and lot size. This is the broker payoff identity
 * (width × lot − credit = max loss) and does not use a saved screenshot.
 */
function verticalPayoffAmounts(trade: JournalTrade): {
  maxProfit: number;
  maxLoss: number;
  widthValue: number;
} | null {
  const legs = preparedLegs(trade).filter(
    (leg) =>
      (leg.optionType === "Call" || leg.optionType === "Put") &&
      leg.strike > 0 &&
      leg.entryPremium > 0 &&
      leg.quantity > 0
  );
  if (legs.length !== 2) return null;
  if (legs[0].optionType !== legs[1].optionType) return null;
  if (legs[0].quantity !== legs[1].quantity) return null;
  const width = Math.abs(legs[0].strike - legs[1].strike);
  if (!(width > 0)) return null;
  const lot = lotMultiplier(trade) ?? 1;
  const contracts = legs[0].quantity;
  const sameSide = legs.every((leg) => leg.side === legs[0].side);
  const strategy = `${trade.strategy} ${trade.optionsMeta?.templateId ?? ""}`.toLowerCase();
  const shortHigher =
    /bull put|bear call|bull_put|bear_call/.test(strategy) ||
    (sameSide &&
      trade.direction === "Short" &&
      legs[0].optionType === "Put" &&
      !/bear put|bull call|bear_put|bull_call/.test(strategy));
  const higher = [...legs].sort((a, b) => b.strike - a.strike)[0];
  const signFor = (leg: (typeof legs)[number]) => {
    if (!sameSide) return leg.side === "Short" ? 1 : -1;
    const legIsHigher = leg.id === higher.id;
    if (shortHigher) return legIsHigher ? 1 : -1;
    return legIsHigher ? -1 : 1;
  };
  const credit = legs.reduce((sum, leg) => {
    return sum + signFor(leg) * leg.entryPremium * contracts * lot;
  }, 0);
  const widthValue = width * contracts * lot;
  if (credit >= 0) {
    return {
      maxProfit: roundMoney(credit),
      maxLoss: roundMoney(Math.max(0, widthValue - credit)),
      widthValue,
    };
  }
  const debit = -credit;
  return {
    maxProfit: roundMoney(Math.max(0, widthValue - debit)),
    maxLoss: roundMoney(debit),
    widthValue,
  };
}

/** Prefer the broker identity: max profit + max loss = strike width × lot. */
function reconciledVerticalPayoff(trade: JournalTrade): {
  maxProfit: number;
  maxLoss: number;
} | null {
  const vertical = verticalPayoffAmounts(trade);
  if (!vertical) return null;
  const payoff = trade.optionsMeta?.payoff;
  const lossCandidates = [
    payoff?.maxLoss != null && !payoff.maxLossUnlimited
      ? Math.abs(payoff.maxLoss)
      : null,
    trade.optionsMeta?.maxRisk != null && trade.optionsMeta.maxRisk > 0
      ? trade.optionsMeta.maxRisk
      : null,
    trade.plannedRisk > 0 ? trade.plannedRisk : null,
  ];
  const savedLossRaw =
    lossCandidates.find(
      (loss): loss is number =>
        loss != null &&
        loss < vertical.widthValue &&
        loss > vertical.widthValue * 0.5
    ) ?? null;
  const savedProfit =
    payoff?.maxProfit != null &&
    !payoff.maxProfitUnlimited &&
    payoff.maxProfit > 0
      ? Math.abs(payoff.maxProfit)
      : null;

  // Max loss on a vertical is most of the width. Rebuilding max profit from
  // that loss matches the broker payoff (width × lot − max loss).
  if (savedLossRaw != null) {
    return {
      maxProfit: roundMoney(vertical.widthValue - savedLossRaw),
      maxLoss: roundMoney(savedLossRaw),
    };
  }

  const breakevenCredit = creditFromBreakeven(trade, vertical);
  if (breakevenCredit != null) {
    return {
      maxProfit: breakevenCredit,
      maxLoss: roundMoney(Math.max(0, vertical.widthValue - breakevenCredit)),
    };
  }

  // Logged fills are the credit the broker collected. A saved payoff screenshot
  // can be a few rupees light; only ignore the fills when they are far above it.
  if (
    vertical.maxProfit > 0 &&
    vertical.maxProfit < vertical.widthValue &&
    (savedProfit == null || vertical.maxProfit <= savedProfit * 1.15)
  ) {
    return {
      maxProfit: vertical.maxProfit,
      maxLoss: vertical.maxLoss,
    };
  }

  if (savedProfit != null && savedProfit < vertical.widthValue) {
    return {
      maxProfit: roundMoney(savedProfit),
      maxLoss: roundMoney(Math.max(0, vertical.widthValue - savedProfit)),
    };
  }

  return { maxProfit: vertical.maxProfit, maxLoss: vertical.maxLoss };
}

/**
 * Bull-put / bear-call credit from the broker breakeven.
 * Bull put: breakeven = short strike − credit per share.
 */
function creditFromBreakeven(
  trade: JournalTrade,
  vertical: { widthValue: number }
): number | null {
  const points = trade.optionsMeta?.payoff?.breakevens;
  if (!points || points.length !== 1) return null;
  const legs = preparedLegs(trade).filter(
    (leg) =>
      (leg.optionType === "Call" || leg.optionType === "Put") && leg.strike > 0
  );
  if (legs.length !== 2 || legs[0].optionType !== legs[1].optionType) return null;
  const lot = lotMultiplier(trade) ?? 1;
  const contracts = legs[0].quantity;
  const width = Math.abs(legs[0].strike - legs[1].strike);
  const higher = [...legs].sort((a, b) => b.strike - a.strike)[0];
  const strategy = `${trade.strategy} ${trade.optionsMeta?.templateId ?? ""}`.toLowerCase();
  const bullPut =
    legs[0].optionType === "Put" &&
    (/bull put|bull_put/.test(strategy) || trade.direction === "Short");
  const bearCall =
    legs[0].optionType === "Call" &&
    (/bear call|bear_call/.test(strategy) || trade.direction === "Short");
  const be = points[0];
  const perShare = bullPut
    ? higher.strike - be
    : bearCall
      ? be - higher.strike
      : null;
  if (perShare == null || !(perShare > 0) || perShare >= width) return null;
  const credit = roundMoney(perShare * contracts * lot);
  if (!(credit > 0) || credit >= vertical.widthValue) return null;
  return credit;
}

/**
 * Open P&L the way the broker marks it: entry cash from the payoff,
 * plus the cash to close at the live premiums.
 */
function pnlFromBrokerPayoff(
  trade: JournalTrade,
  premiums: number[]
): number | null {
  const entry = brokerEntryCash(trade);
  const legs = preparedLegs(trade);
  if (entry == null || premiums.length < legs.length) return null;
  return roundMoney(entry + signedCloseCash(trade, premiums));
}

/** Cash at entry for a vertical: credit received, or debit paid. */
function verticalEntryCash(
  trade: JournalTrade,
  vertical: { maxProfit: number; maxLoss: number }
): number {
  const legs = preparedLegs(trade);
  const netPerShare = legs.reduce((sum, leg) => {
    const sign = leg.side === "Short" ? 1 : -1;
    return sum + sign * leg.entryPremium;
  }, 0);
  if (netPerShare >= 0 || trade.direction === "Short") return vertical.maxProfit;
  return -vertical.maxLoss;
}

function clampDefinedVerticalPnl(trade: JournalTrade, pnl: number) {
  const vertical = reconciledVerticalPayoff(trade);
  if (!vertical) return roundMoney(pnl);
  const floor = -Math.abs(vertical.maxLoss);
  const ceiling = vertical.maxProfit;
  return roundMoney(Math.min(ceiling, Math.max(floor, pnl)));
}

/** Same rupee P&L as the broker: entry credit (or debit) plus cash to close at live premiums. */
function chainUnrealizedPnl(trade: JournalTrade, premiums: number[]) {
  const legs = preparedLegs(trade);
  const lot = lotMultiplier(trade) ?? 1;
  if (legs.length && premiums.length >= legs.length) {
    const raw = legs.reduce((sum, leg, index) => {
      const ltp = premiums[index];
      const fill = recoveredEntryPremium(trade, leg, ltp);
      const sign = verticalLegPnlSign(legs, index, fill, ltp);
      return sum + (ltp - fill) * leg.quantity * lot * sign;
    }, 0);
    return clampDefinedVerticalPnl(trade, raw);
  }
  const vertical = reconciledVerticalPayoff(trade);
  if (vertical && premiums.length >= legs.length) {
    return clampDefinedVerticalPnl(
      trade,
      verticalEntryCash(trade, vertical) + signedCloseCash(trade, premiums)
    );
  }
  const broker = pnlFromBrokerPayoff(trade, premiums);
  if (broker != null) return clampDefinedVerticalPnl(trade, broker);
  return 0;
}

/** Per-leg average used on the desk: recovered fill when OCR stored LTP as avg. */
export function optionsLegFillPremiums(
  trade: JournalTrade,
  premiums: number[] | null
): number[] | null {
  const legs = preparedLegs(trade);
  if (!legs.length) return null;
  return legs.map((leg, index) => {
    const ltp = premiums?.[index];
    if (ltp == null || !(ltp > 0)) return leg.entryPremium;
    return recoveredEntryPremium(trade, leg, ltp);
  });
}

/**
 * Live premium of each open leg, in leg order. `null` when the position is
 * closed or the underlying price is unknown.
 */
/** Live exchange marks per leg (NSE/BSE). No model fallback. */
export function optionsExchangeLegPremiums(
  trade: JournalTrade,
  now = new Date()
): number[] | null {
  return chainPremiums(trade);
}

/**
 * Close an open options position at the live leg marks.
 * Returns null when those marks are not available yet.
 */
export function closeOptionsPositionAtMarket(
  trade: JournalTrade,
  exitDate: string,
  spot: number | null
): JournalTrade | null {
  if ((trade.status ?? "Closed") !== "Active") return null;
  const legs = trade.optionsMeta?.legs ?? [];
  if (!legs.length) return null;

  const premiums = optionsOpenLegPremiums(trade, spot);
  if (!premiums || premiums.length < legs.length) return null;
  if (premiums.some((premium) => !Number.isFinite(premium) || premium < 0)) {
    return null;
  }

  const exitPrice = chainCloseMark(trade, premiums);
  const marked = chainUnrealizedPnl(trade, premiums);
  if (!Number.isFinite(exitPrice) || marked == null || !Number.isFinite(marked)) {
    return null;
  }

  const prepared = preparedLegs(trade);
  const closed: JournalTrade = {
    ...trade,
    status: "Closed",
    exitDate,
    exitPrice,
    optionsMeta: {
      ...trade.optionsMeta!,
      legs: legs.map((leg, index) => {
        const next = prepared[index];
        return {
          ...leg,
          strike: next?.strike ?? leg.strike,
          optionType: next?.optionType ?? leg.optionType,
          side: next?.side ?? leg.side,
          entryPremium: next
            ? recoveredEntryPremium(trade, next, premiums[index])
            : leg.entryPremium,
          exitPremium: premiums[index],
        };
      }),
      exitMarked: true,
    },
  };
  const pnl = marked;
  const basis = optionsPremiumBasis(closed);
  const holdMs =
    new Date(exitDate).getTime() - new Date(trade.entryDate).getTime();

  return {
    ...closed,
    pnl,
    roi: basis > 0 ? Math.round((pnl / basis) * 10000) / 100 : trade.roi,
    holdTimeHours: Math.round(Math.max(holdMs / (1000 * 60 * 60), 0) * 100) / 100,
    outcome: outcomeFromPnl(pnl),
    realizedRisk: pnl < 0 ? Math.abs(pnl) : 0,
    executions: [
      ...(trade.executions?.length
        ? trade.executions
        : [
            {
              id: crypto.randomUUID(),
              time: trade.entryDate,
              side: "Entry" as const,
              price: trade.entryPrice,
              quantity: trade.quantity,
              fees: trade.fees ?? 0,
            },
          ]),
      {
        id: crypto.randomUUID(),
        time: exitDate,
        side: "Exit" as const,
        price: exitPrice,
        quantity: trade.quantity,
        fees: 0,
      },
    ],
  };
}

function settlementPremiums(trade: JournalTrade, spot: number) {
  const legs = preparedLegs(trade);
  if (!legs.length) return null;
  return legs.map((leg) => {
    const intrinsic =
      leg.optionType === "Put"
        ? Math.max(0, leg.strike - spot)
        : Math.max(0, spot - leg.strike);
    return roundMoney(Math.max(0.05, intrinsic));
  });
}

export function optionsOpenLegPremiums(
  trade: JournalTrade,
  spot: number | null,
  now = new Date()
): number[] | null {
  if (!usesLiveLegMarks(trade)) return null;
  const chain = chainPremiums(trade);
  const markSpot = verticalSpot(trade, spot);
  const legs = preparedLegs(trade);
  const vertical =
    legs.length === 2 && legs[0]?.optionType === legs[1]?.optionType;
  // A vertical's broker P&L is the exchange last prices, even when a thin
  // contract last-traded below intrinsic. Defined-risk P&L is still clamped.
  if (chain && (vertical || chainMarksPlausible(trade, chain, markSpot))) {
    return chain;
  }
  if (markSpot != null && markSpot > 0 && preparedLegs(trade).length === 2) {
    return settlementPremiums(trade, markSpot);
  }
  if (markSpot != null && markSpot > 0) {
    const plan = buildPlan(trade, markSpot);
    if (plan) return quoteLegPrices(plan, markSpot, markAsOf(trade));
  }
  if (chain) return chain;
  if (usesExchangeOptionMarks(trade)) return null;
  return null;
}

/**
 * Per-share price to close, on the same scale as `entryPrice` and `profitTarget`.
 * Credit spreads: debit required to buy the spread back. Debit spreads: credit
 * received to sell it.
 */
function chainCloseMark(trade: JournalTrade, premiums: number[]) {
  const legs = preparedLegs(trade);
  const contracts = contractCount(trade);
  const close =
    legs.reduce((sum, leg, index) => {
      const sign = leg.side === "Short" ? 1 : -1;
      return sum + sign * premiums[index] * leg.quantity;
    }, 0) / contracts;
  const mark = trade.direction === "Short" ? close : -close;
  return Math.max(0, Math.round(mark * 100) / 100);
}

/** Estimated spread mark (per-share premium to close). */
export function optionsSpreadMark(
  trade: JournalTrade,
  spot: number | null
): number | null {
  if ((trade.status ?? "Closed") !== "Active") {
    return trade.exitPrice > 0 ? trade.exitPrice : trade.entryPrice;
  }

  const chain = chainPremiums(trade);
  if (chain) return chainCloseMark(trade, chain);

  if (spot != null && spot > 0) {
    const plan = buildPlan(trade, spot);
    if (plan) {
      return quoteSpread(plan, spot, markAsOf(trade)).exitPrice;
    }
  }

  return trade.entryPrice;
}

/**
 * Open P&L in account currency — same leg math as the broker:
 * Σ (mark − entry premium) × lots × lot size, signed per long/short leg.
 * Uses exchange leg marks when available; otherwise per-leg model marks at spot.
 */
export function optionsOpenUnrealizedPnl(
  trade: JournalTrade,
  spot: number | null
): number | null {
  if (!usesLiveLegMarks(trade)) return 0;

  const legs = preparedLegs(trade);
  if (legs.length) {
    const premiums = optionsOpenLegPremiums(trade, spot);
    if (!premiums) {
      return usesExchangeOptionMarks(trade) ? null : 0;
    }
    return chainUnrealizedPnl(trade, premiums);
  }

  const mark = optionsSpreadMark(trade, spot);
  if (mark == null) return 0;
  return pnlFromMarks(trade, trade.entryPrice, mark);
}

/**
 * Per-share close prices where the spread reaches full max profit and full max
 * loss. A worthless close is a tiny positive price so the progress bar still
 * treats it as a real level.
 */
export function optionsMaxOutcomePrices(
  trade: JournalTrade,
  spot: number | null
): { profitTarget: number; stopLoss: number } {
  const entry = trade.entryPrice;
  const isCredit = trade.direction === "Short";
  const scale = sharesScale(trade);
  const payoff = trade.optionsMeta?.payoff;

  let maxProfitPerShare: number | null = null;
  let maxLossPerShare: number | null = null;

  if (
    payoff?.maxProfit != null &&
    !payoff.maxProfitUnlimited &&
    payoff.maxProfit > 0 &&
    scale > 0
  ) {
    maxProfitPerShare = Math.abs(payoff.maxProfit) / scale;
  }
  if (
    payoff?.maxLoss != null &&
    !payoff.maxLossUnlimited &&
    Math.abs(payoff.maxLoss) > 0 &&
    scale > 0
  ) {
    maxLossPerShare = Math.abs(payoff.maxLoss) / scale;
  }

  if ((maxProfitPerShare == null || maxLossPerShare == null) && entry > 0) {
    const planSpot =
      spot != null && spot > 0
        ? spot
        : trade.optionsMeta?.spotAtEntry != null &&
            trade.optionsMeta.spotAtEntry > 0
          ? trade.optionsMeta.spotAtEntry
          : null;
    if (planSpot != null) {
      const plan = buildOptionsPlan(trade, planSpot);
      if (plan) {
        if (
          maxProfitPerShare == null &&
          plan.maxProfit != null &&
          plan.maxProfit > 0
        ) {
          maxProfitPerShare = plan.maxProfit;
        }
        if (maxLossPerShare == null && plan.maxLoss != null && plan.maxLoss > 0) {
          maxLossPerShare = plan.maxLoss;
        }
      }
    }
  }

  return {
    profitTarget:
      maxProfitPerShare != null && entry > 0
        ? outcomeLevel(isCredit ? entry - maxProfitPerShare : entry + maxProfitPerShare)
        : trade.profitTarget,
    stopLoss:
      maxLossPerShare != null && entry > 0
        ? outcomeLevel(isCredit ? entry + maxLossPerShare : entry - maxLossPerShare)
        : trade.stopLoss,
  };
}

/** Max profit in account currency for a defined-risk spread. */
export function optionsMaxProfitAmount(
  trade: JournalTrade,
  spot: number | null
): number | null {
  const payoff = trade.optionsMeta?.payoff;
  if (payoff?.maxProfitUnlimited) return null;

  const vertical = reconciledVerticalPayoff(trade);
  if (vertical && vertical.maxProfit > 0) return vertical.maxProfit;

  if (payoff?.maxProfit != null && payoff.maxProfit > 0) {
    return Math.round(Math.abs(payoff.maxProfit) * 100) / 100;
  }

  const scale = sharesScale(trade);
  if (!(scale > 0) || !(trade.entryPrice > 0)) return null;
  const planSpot =
    spot != null && spot > 0
      ? spot
      : trade.optionsMeta?.spotAtEntry != null &&
          trade.optionsMeta.spotAtEntry > 0
        ? trade.optionsMeta.spotAtEntry
        : null;
  if (planSpot == null) return null;
  const plan = buildOptionsPlan(trade, planSpot);
  if (plan?.maxProfit == null || !(plan.maxProfit > 0)) return null;
  return Math.round(plan.maxProfit * scale * 100) / 100;
}

/** Max loss in account currency for a defined-risk spread. */
export function optionsMaxLossAmount(
  trade: JournalTrade,
  spot: number | null
): number | null {
  const payoff = trade.optionsMeta?.payoff;
  if (payoff?.maxLossUnlimited) return null;

  const vertical = reconciledVerticalPayoff(trade);
  if (vertical && vertical.maxLoss > 0) return vertical.maxLoss;

  if (payoff?.maxLoss != null && Math.abs(payoff.maxLoss) > 0) {
    return Math.round(Math.abs(payoff.maxLoss) * 100) / 100;
  }

  const scale = sharesScale(trade);
  if (!(scale > 0) || !(trade.entryPrice > 0)) return null;
  const planSpot =
    spot != null && spot > 0
      ? spot
      : trade.optionsMeta?.spotAtEntry != null &&
          trade.optionsMeta.spotAtEntry > 0
        ? trade.optionsMeta.spotAtEntry
        : null;
  if (planSpot == null) return null;
  const plan = buildOptionsPlan(trade, planSpot);
  if (plan?.maxLoss == null || !(plan.maxLoss > 0)) return null;
  return Math.round(plan.maxLoss * scale * 100) / 100;
}

/** Target/stop progress from live P&L vs max profit/loss (matches options journal). */
export type OptionsTargetStopProgress = {
  pnl: number;
  maxProfit: number | null;
  maxLoss: number | null;
  targetPct: number;
  stopPct: number;
  /** True when live P&L has hit max profit on a defined-risk trade. */
  atTarget: boolean;
  marksPending: boolean;
};

export function optionsTargetStopProgress(
  trade: JournalTrade,
  spot: number | null
): OptionsTargetStopProgress {
  const pnlRaw = optionsPositionProfit(trade, spot);
  const marksPending = pnlRaw == null;
  const pnl = pnlRaw ?? 0;
  const maxProfit = optionsMaxProfitAmount(trade, spot);
  const maxLoss = optionsMaxLossAmount(trade, spot);
  const targetPct =
    !marksPending &&
    maxProfit != null &&
    maxProfit > 0 &&
    pnl > 0 &&
    pnl <= maxProfit
      ? Math.min(100, (pnl / maxProfit) * 100)
      : 0;
  const atTarget = targetPct >= 100;
  const stopPct =
    !marksPending &&
    maxLoss != null &&
    maxLoss > 0 &&
    pnl < 0
      ? Math.min(100, (-pnl / maxLoss) * 100)
      : 0;
  return { pnl, maxProfit, maxLoss, targetPct, stopPct, atTarget, marksPending };
}

function outcomeLevel(price: number) {
  if (!(price > 0.0001)) return 0.0001;
  return Math.round(price * 100) / 100;
}

/** Premium paid or received, in account currency. */
export function optionsPremiumBasis(trade: JournalTrade): number {
  return (
    Math.abs(trade.entryPrice) * sharesScale(trade)
  );
}

/** Broker margin posted for the structure, falling back to funds needed. */
export function optionsTradeMargin(trade: JournalTrade): number {
  const payoff = trade.optionsMeta?.payoff;
  const value = payoff?.marginNeeded ?? payoff?.fundsNeeded ?? 0;
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** P&L as a percent of the margin posted for this trade. */
export function optionsProfitOnMarginPct(
  profit: number,
  margin: number
): number | null {
  if (!(margin > 0) || !Number.isFinite(profit)) return null;
  return Math.round((profit / margin) * 10000) / 100;
}

/** Open = exchange leg marks (NSE/BSE) or null while loading; closed = booked P&L. */
export function optionsPositionProfit(
  trade: JournalTrade,
  spot: number | null
): number | null {
  if (usesLiveLegMarks(trade)) {
    return optionsOpenUnrealizedPnl(trade, spot);
  }
  return optionsBookedPnl(trade);
}

const DAY_PROFIT_KEY = "options-journal-day-profit";
const DAY_BASELINE_KEY = "options-journal-day-baseline";
/** Bump when day-P&L logic changes so browsers drop stale frozen values. */
const DAY_PROFIT_SCHEMA = 6;
const DAY_PROFIT_SCHEMA_KEY = "options-journal-day-profit-schema";

function ensureDayProfitStorageSchema() {
  if (typeof window === "undefined") return;
  try {
    const current = window.localStorage.getItem(DAY_PROFIT_SCHEMA_KEY);
    if (current === String(DAY_PROFIT_SCHEMA)) return;
    window.localStorage.removeItem(DAY_PROFIT_KEY);
    window.localStorage.removeItem(DAY_BASELINE_KEY);
    window.localStorage.setItem(
      DAY_PROFIT_SCHEMA_KEY,
      String(DAY_PROFIT_SCHEMA)
    );
  } catch {
    // ignore storage failures
  }
}

type FrozenDayProfit = {
  market: ListingMarketId;
  date: string;
  value: number;
};

function sessionIsLive(market: ListingMarketId, now: Date) {
  if (isListingMarketNonTradingDay(market, now)) return false;
  return isListingMarketOpen(market, now);
}

function positionMarket(position: OptionsPositionView): ListingMarketId {
  return normalizeListingMarket(position.source.listingMarket ?? "IN_NSE");
}

function readFrozenDayProfit(): FrozenDayProfit[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DAY_PROFIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FrozenDayProfit[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function frozenDayProfit(market: ListingMarketId, date: string): number | null {
  const row = readFrozenDayProfit().find(
    (item) => item.market === market && item.date === date
  );
  return row ? row.value : null;
}

function rememberDayProfit(
  market: ListingMarketId,
  date: string,
  value: number,
  overwrite: boolean
) {
  if (typeof window === "undefined") return;
  const rows = readFrozenDayProfit();
  const index = rows.findIndex((row) => row.market === market && row.date === date);
  if (index !== -1 && !overwrite) return;
  const next = index === -1 ? rows : rows.filter((_, rowIndex) => rowIndex !== index);
  next.push({ market, date, value });
  window.localStorage.setItem(DAY_PROFIT_KEY, JSON.stringify(next.slice(-400)));
}

function positionsOpenOnDate(positions: OptionsPositionView[], ymd: string) {
  return positions.filter((position) => {
    if (position.entryDate.slice(0, 10) > ymd) return false;
    if (position.status === "Open") return true;
    const exit = position.exitDate.slice(0, 10);
    return exit.length > 0 && exit >= ymd;
  }).length;
}

/** Session P&L by date for the options book. Today uses the live marks. */
export function optionsDailyPnlHistory(
  positions: OptionsPositionView[],
  now = new Date()
): { date: string; pnl: number; trades: number }[] {
  optionsDailyBookProfit(positions, now);
  const markets = new Set(positions.map(positionMarket));
  const totals = new Map<string, number>();

  for (const row of readFrozenDayProfit()) {
    if (!markets.has(row.market)) continue;
    totals.set(row.date, (totals.get(row.date) ?? 0) + row.value);
  }

  for (const market of markets) {
    const date = measuredSessionDate(market, now);
    if (!date) continue;
    const live = sumMarketDayPnl(
      positions.filter((position) => positionMarket(position) === market),
      now
    );
    if (live == null) continue;
    totals.set(date, live.value);
  }

  return [...totals.entries()]
    .map(([date, pnl]) => ({
      date,
      pnl: Math.round(pnl * 100) / 100,
      trades: positionsOpenOnDate(positions, date),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type OptionLegClosePoint = { date: string; close: number };

export type OptionLegCloseSeries = {
  symbol: string;
  expiry: string;
  strike: number;
  optionType: "Call" | "Put";
  closes: OptionLegClosePoint[];
};

/** Legs whose past sessions can be rebuilt from NSE daily option closes. */
export function optionDailyCloseQueries(positions: OptionsPositionView[]) {
  const seen = new Set<string>();
  const queries: {
    symbol: string;
    expiry: string;
    strike: number;
    optionType: "Call" | "Put";
  }[] = [];
  for (const position of positions) {
    const market = normalizeListingMarket(position.source.listingMarket ?? "IN_NSE");
    if (market !== "IN_NSE" && market !== "IN_BSE") continue;
    const symbol = normalizeEquityTicker(position.underlying);
    for (const leg of position.source.optionsMeta?.legs ?? []) {
      const expiry = leg.expiry?.slice(0, 10) ?? "";
      if (!symbol || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !(leg.strike > 0)) continue;
      if (leg.optionType !== "Call" && leg.optionType !== "Put") continue;
      const key = optionLegMarkKey(symbol, expiry, leg.strike, leg.optionType);
      if (seen.has(key)) continue;
      seen.add(key);
      queries.push({ symbol, expiry, strike: leg.strike, optionType: leg.optionType });
    }
  }
  return queries;
}

type SortedCloses = { dates: string[]; price: Map<string, number> };

function priorClose(series: SortedCloses, ymd: string): number | null {
  let price: number | null = null;
  for (const date of series.dates) {
    if (date >= ymd) break;
    const next = series.price.get(date);
    if (next != null) price = next;
  }
  return price;
}

function positionHeldOn(
  position: OptionsPositionView,
  ymd: string,
  market: ListingMarketId
) {
  const entry = entryDayKey(position.entryDate, market);
  if (!entry || ymd < entry) return false;
  if (position.status === "Open") return true;
  const exit = entryDayKey(position.exitDate, market);
  return Boolean(exit) && ymd <= exit;
}

/**
 * Past session P&L from exchange daily closes. The live session is omitted;
 * that bar still comes from the marks saved for today.
 */
export function optionsDailyPnlFromCloses(
  positions: OptionsPositionView[],
  series: OptionLegCloseSeries[],
  now = new Date()
): { date: string; pnl: number; trades: number }[] {
  const books = new Map<string, SortedCloses>();
  for (const leg of series) {
    const expiry = leg.expiry.slice(0, 10);
    const key = optionLegMarkKey(
      normalizeEquityTicker(leg.symbol),
      expiry,
      leg.strike,
      leg.optionType
    );
    const price = new Map<string, number>();
    for (const point of leg.closes) {
      if (point.close > 0) price.set(point.date, point.close);
    }
    books.set(key, { dates: [...price.keys()].sort(), price });
  }

  const liveDates = new Set<string>();
  for (const market of new Set(positions.map(positionMarket))) {
    const live = measuredSessionDate(market, now);
    if (live) liveDates.add(live);
  }

  const dates = new Set<string>();
  for (const book of books.values()) {
    for (const date of book.dates) {
      if (!liveDates.has(date)) dates.add(date);
    }
  }

  const totals = new Map<string, { pnl: number; trades: number }>();
  for (const date of dates) {
    let pnl = 0;
    let trades = 0;
    for (const position of positions) {
      const market = positionMarket(position);
      if (!isListingMarketTradingSessionYmd(market, date)) continue;
      if (!positionHeldOn(position, date, market)) continue;
      const trade = position.source;
      const legs = trade.optionsMeta?.legs ?? [];
      if (!legs.length) continue;
      const lot = lotMultiplier(trade) ?? 1;
      const symbol = normalizeEquityTicker(position.underlying);
      const entry = entryDayKey(trade.entryDate, market);
      const exit = position.status === "Open" ? null : entryDayKey(position.exitDate, market);
      let legPnl = 0;
      let complete = true;
      for (const leg of legs) {
        if (leg.optionType !== "Call" && leg.optionType !== "Put") {
          complete = false;
          break;
        }
        const expiry = leg.expiry?.slice(0, 10) ?? "";
        const book = books.get(
          optionLegMarkKey(symbol, expiry, leg.strike, leg.optionType)
        );
        const mark =
          exit != null && date === exit && leg.exitPremium > 0
            ? leg.exitPremium
            : book?.price.get(date);
        const baseline =
          entry != null && date === entry
            ? leg.entryPremium
            : book
              ? priorClose(book, date)
              : null;
        if (mark == null || baseline == null || !(baseline > 0) || !(mark > 0)) {
          complete = false;
          break;
        }
        const sign = leg.side === "Short" ? -1 : 1;
        legPnl += (mark - baseline) * leg.quantity * lot * sign;
      }
      if (!complete) continue;
      pnl += legPnl;
      trades += 1;
    }
    if (trades === 0) continue;
    totals.set(date, { pnl: roundMoney(pnl), trades });
  }

  return [...totals.entries()]
    .map(([date, row]) => ({ date, pnl: row.pnl, trades: row.trades }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

type LegBaseline = { key: string; date: string; close: number };

function readLegBaselines(): LegBaseline[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DAY_BASELINE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LegBaseline[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Remember the exchange previous close. A later chain update replaces it. */
function rememberLegBaseline(key: string, date: string, close: number) {
  if (typeof window === "undefined" || !(close > 0)) return;
  const rows = readLegBaselines();
  const existing = rows.find((row) => row.key === key && row.date === date);
  if (existing && existing.close === close) return;
  const next = rows.filter((row) => !(row.key === key && row.date === date));
  next.push({ key, date, close });
  window.localStorage.setItem(DAY_BASELINE_KEY, JSON.stringify(next.slice(-400)));
}

function legSessionBaseline(
  symbol: string,
  expiry: string,
  strike: number,
  optionType: "Call" | "Put",
  market: ListingMarketId,
  now: Date
): { price: number | null; stored: boolean } {
  const session = sessionIsLive(market, now)
    ? todayYmdForListingMarket(market, now)
    : lastClosedTradingSessionYmd(market, now);
  if (!session) return { price: null, stored: false };
  const key = optionLegMarkKey(symbol, expiry, strike, optionType);
  const stored = readLegBaselines().find(
    (row) => row.key === key && row.date === session
  );
  const live = getOptionLegClose(symbol, expiry, strike, optionType);
  if (sessionIsLive(market, now) && live != null) {
    rememberLegBaseline(key, session, live);
    return { price: live, stored: true };
  }
  if (stored) return { price: stored.close, stored: true };
  return { price: live, stored: false };
}

/** Today's mark change for an open position. Null until every leg has a price. */
function measuredSessionDate(market: ListingMarketId, now: Date) {
  return sessionIsLive(market, now)
    ? todayYmdForListingMarket(market, now)
    : lastClosedTradingSessionYmd(market, now);
}

function openPositionDayPnl(
  trade: JournalTrade,
  now: Date
): { pnl: number; trusted: boolean } | null {
  const market = normalizeListingMarket(trade.listingMarket ?? "IN_NSE");
  const session = measuredSessionDate(market, now);
  const openedToday =
    session != null && entryDayKey(trade.entryDate, market) === session;
  const legs = preparedLegs(trade);
  if (!legs.length) return null;
  const lot = lotMultiplier(trade) ?? 1;
  const symbol = markSymbol(trade);
  const premiums: number[] = [];
  for (const leg of legs) {
    if (!leg.expiry || !(leg.strike > 0)) return null;
    const ltp = legLtpForPnl(trade, leg);
    if (ltp == null) return null;
    premiums.push(ltp);
  }
  let total = 0;
  let trusted = true;
  for (let index = 0; index < legs.length; index += 1) {
    const leg = legs[index];
    const ltp = premiums[index];
    const baseline = openedToday
      ? { price: leg.entryPremium, stored: true }
      : legSessionBaseline(
          symbol,
          leg.expiry,
          leg.strike,
          leg.optionType,
          market,
          now
        );
    const baselinePrice = baseline.price ?? premiums[index];
    if (baselinePrice == null || !(baselinePrice > 0)) return null;
    if (!baseline.stored && baseline.price != null) trusted = false;
    const sign = leg.side === "Short" ? -1 : 1;
    total += (ltp - baselinePrice) * leg.quantity * lot * sign;
  }
  return { pnl: roundMoney(total), trusted };
}

function closedTodayPnl(position: OptionsPositionView, now: Date): number | null {
  if (position.status === "Open") return null;
  const market = positionMarket(position);
  const session = measuredSessionDate(market, now);
  if (!session) return null;
  if (entryDayKey(position.entryDate, market) !== session) return null;
  if (entryDayKey(position.exitDate, market) !== session) return null;
  return optionsBookedPnl(position.source);
}

function sumMarketDayPnl(
  positions: OptionsPositionView[],
  now: Date
): { value: number; trusted: boolean } | null {
  let total = 0;
  let priced = 0;
  let trusted = true;
  const openCount = positions.filter((position) => position.status === "Open").length;
  for (const position of positions) {
    if (position.status === "Open") {
      const day = openPositionDayPnl(position.source, now);
      if (day == null) {
        trusted = false;
        continue;
      }
      if (!day.trusted) trusted = false;
      total += day.pnl;
      priced += 1;
      continue;
    }
    const booked = closedTodayPnl(position, now);
    if (booked == null) continue;
    total += booked;
    priced += 1;
  }
  if (priced === 0 || priced < openCount) return null;
  return { value: Math.round(total * 100) / 100, trusted };
}

/**
 * One session of options P&L. While the market is open this is today's move
 * from the prior close (or from entry, if the trade was opened today). After
 * the close the last figure is kept until the next session starts.
 */
export function optionsDailyBookProfit(
  positions: OptionsPositionView[],
  now = new Date()
): number {
  ensureDayProfitStorageSchema();
  const markets = new Set(positions.map(positionMarket));
  if (markets.size === 0) return 0;

  let total = 0;
  for (const market of markets) {
    const mine = positions.filter((position) => positionMarket(position) === market);
    const live = sumMarketDayPnl(mine, now);
    if (sessionIsLive(market, now)) {
      if (live != null) {
        rememberDayProfit(
          market,
          todayYmdForListingMarket(market, now),
          live.value,
          true
        );
      }
      total += live?.value ?? 0;
      continue;
    }
    const closedDate = lastClosedTradingSessionYmd(market, now);
    if (closedDate && live?.trusted) {
      rememberDayProfit(market, closedDate, live.value, true);
      total += live.value;
      continue;
    }
    if (closedDate) {
      const frozen = frozenDayProfit(market, closedDate);
      if (frozen != null) {
        total += frozen;
        continue;
      }
      if (live != null) {
        rememberDayProfit(market, closedDate, live.value, false);
        total += live.value;
        continue;
      }
    }
    total += 0;
  }
  return Math.round(total * 100) / 100;
}

/** Return on the premium, using the live mark while the position is open. */
export function optionsPositionRoi(
  trade: JournalTrade,
  spot: number | null
): number {
  const entry =
    (trade.status ?? "Closed") === "Active" ? brokerEntryCash(trade) : null;
  const basis =
    entry != null && entry !== 0 ? Math.abs(entry) : optionsPremiumBasis(trade);
  if (basis <= 0) return trade.roi;
  const profit = optionsPositionProfit(trade, spot);
  if (profit == null) return trade.roi;
  return Math.round((profit / basis) * 10000) / 100;
}
