import { normalizeListingMarket } from "@/lib/equity-listing-markets";
import type { JournalTrade } from "@/lib/journal-types";
import {
  optionUnderlyingSymbol,
  optionsLotCount,
  sharesPerOptionLot,
} from "@/lib/nse-fo-lot-size";
import type { OptionsLegMeta, OptionsTemplateId } from "@/lib/options-trade-meta";

type StrikeLeg = Pick<
  OptionsLegMeta,
  "side" | "optionType" | "strike" | "entryPremium" | "quantity"
>;

type VerticalShape = {
  optionType: "Call" | "Put";
  shortStrike: number;
  longStrike: number;
};

const VERTICAL_STRATEGY_NAME: Record<
  "bull_put_spread" | "bear_put_spread" | "bull_call_spread" | "bear_call_spread",
  string
> = {
  bull_put_spread: "Bull Put Spread",
  bear_put_spread: "Bear Put Spread",
  bull_call_spread: "Bull Call Spread",
  bear_call_spread: "Bear Call Spread",
};

function money(value: number) {
  return Math.round(value * 100) / 100;
}

function strikeStep(value: number) {
  if (value >= 10_000) return 100;
  if (value >= 200) return 50;
  return 5;
}

/** Nearest listed strike. 2850.45 → 2850, 7867.8 + 32.2 → 7900. */
function snapListedStrike(value: number) {
  const cents = money(value);
  if (!(cents > 0)) return cents;
  const step = strikeStep(cents);
  return Math.round(cents / step) * step;
}

/** Credit puts short the higher strike; credit calls short the lower strike. */
function orientVerticalLegs<T extends StrikeLeg>(legs: T[], isCredit: boolean): T[] {
  const shortLeg = legs.find((leg) => leg.side === "Short");
  const longLeg = legs.find((leg) => leg.side === "Long");
  if (!shortLeg || !longLeg) return legs;
  const isPut = shortLeg.optionType === "Put";
  const shortShouldBeHigher = isCredit ? isPut : !isPut;
  const shortIsHigher = shortLeg.strike > longLeg.strike;
  if (shortShouldBeHigher === shortIsHigher) return legs;
  return legs.map((leg) => {
    if (leg === shortLeg) return { ...leg, strike: longLeg.strike };
    if (leg === longLeg) return { ...leg, strike: shortLeg.strike };
    return leg;
  });
}

function impliedBreakeven(
  shape: VerticalShape,
  isCredit: boolean,
  gap: number
) {
  if (isCredit && shape.optionType === "Put") return shape.shortStrike - gap;
  if (isCredit) return shape.shortStrike + gap;
  if (shape.optionType === "Put") return shape.longStrike - gap;
  return shape.longStrike + gap;
}

function verticalTemplate(
  isCredit: boolean,
  isPut: boolean
): keyof typeof VERTICAL_STRATEGY_NAME {
  if (isPut) return isCredit ? "bull_put_spread" : "bear_put_spread";
  return isCredit ? "bear_call_spread" : "bull_call_spread";
}

/**
 * A vertical's saved payoff fixes strikes and put/call when a logged contract
 * disagrees with it. Width = (max profit + max loss) / lot. Breakeven plus the
 * credit or debit pins both strikes, and put vs call is whichever reconstruction
 * matches that breakeven. A MUTHOOTFIN 2800/2750 PE debit whose payoff breaks
 * even at 2856 is the 2850/2900 CE bull call.
 */
export function reconcileVerticalLegStrikes<T extends StrikeLeg>(
  trade: JournalTrade,
  legs: T[],
  lotSize: number
): T[] {
  if (trade.optionsMeta?.lockStrikes) return legs;
  if (legs.length !== 2 || !(lotSize > 0)) return legs;
  if (legs[0].optionType !== legs[1].optionType) return legs;
  if (legs[0].quantity !== legs[1].quantity || !(legs[0].quantity > 0)) return legs;
  if (legs.some((leg) => !(leg.strike > 0) || !(leg.entryPremium > 0))) return legs;

  const payoff = trade.optionsMeta?.payoff;
  const breakevens = payoff?.breakevens;
  if (
    !payoff ||
    payoff.maxProfitUnlimited ||
    payoff.maxLossUnlimited ||
    !breakevens ||
    breakevens.length !== 1 ||
    !(breakevens[0] > 0)
  ) {
    return legs;
  }

  const listedShort = legs.find((leg) => leg.side === "Short");
  const listedLong = legs.find((leg) => leg.side === "Long");
  if (!listedShort || !listedLong) return legs;

  const scale = legs[0].quantity * lotSize;
  const perShare = money(listedShort.entryPremium - listedLong.entryPremium);
  const fillsCredit = perShare > 0;
  const gap = Math.abs(perShare);
  const loggedWidth = Math.abs(listedShort.strike - listedLong.strike);
  const premiumCash = gap * scale;
  const widthValue = loggedWidth > 0 ? loggedWidth * scale : 0;

  let maxProfit =
    payoff.maxProfit != null && payoff.maxProfit > 0
      ? Math.abs(payoff.maxProfit)
      : null;
  let maxLoss =
    payoff.maxLoss != null && Math.abs(payoff.maxLoss) > 0
      ? Math.abs(payoff.maxLoss)
      : null;
  if ((maxProfit == null || maxLoss == null) && widthValue > 0 && premiumCash > 0) {
    if (fillsCredit) {
      maxProfit = maxProfit ?? premiumCash;
      maxLoss = maxLoss ?? Math.max(0, widthValue - premiumCash);
    } else {
      maxLoss = maxLoss ?? premiumCash;
      maxProfit = maxProfit ?? Math.max(0, widthValue - premiumCash);
    }
  }
  if (maxProfit == null || maxLoss == null || !(maxProfit > 0) || !(maxLoss > 0)) {
    return legs;
  }

  const payoffSpan = maxProfit + maxLoss;
  const payoffLooksPerShare =
    loggedWidth > 0 && Math.abs(payoffSpan - loggedWidth) <= 0.51;
  const unit = payoffLooksPerShare ? 1 : scale;
  const widthPoints = payoffLooksPerShare ? loggedWidth : payoffSpan / scale;
  if (!(widthPoints > 0) || !Number.isFinite(widthPoints)) return legs;

  const profitPerShare = maxProfit / unit;
  const lossPerShare = maxLoss / unit;
  const matchesProfit = Math.abs(gap - profitPerShare) <= 0.15;
  const matchesLoss = Math.abs(gap - lossPerShare) <= 0.15;
  let isCredit = fillsCredit;
  let swapSides = false;
  if (fillsCredit && !matchesProfit && matchesLoss) {
    if (listedShort.optionType === "Call") {
      isCredit = false;
      swapSides = true;
    } else {
      const creditCash = maxLoss;
      maxLoss = maxProfit;
      maxProfit = creditCash;
      isCredit = true;
    }
  } else if (!fillsCredit && !matchesLoss && matchesProfit) {
    isCredit = true;
    swapSides = true;
  } else if (fillsCredit && !matchesProfit) {
    return legs;
  } else if (!fillsCredit && !matchesLoss) {
    return legs;
  }

  const working = swapSides
    ? legs.map((leg) => ({
        ...leg,
        side:
          leg.side === "Short" ? "Long" : leg.side === "Long" ? "Short" : leg.side,
      }))
    : legs;
  const oriented = orientVerticalLegs(working, isCredit);
  const shortLeg = oriented.find((leg) => leg.side === "Short");
  const longLeg = oriented.find((leg) => leg.side === "Long");
  if (!shortLeg || !longLeg) return legs;

  const breakeven = breakevens[0];
  const implied = impliedBreakeven(
    {
      optionType: shortLeg.optionType,
      shortStrike: shortLeg.strike,
      longStrike: longLeg.strike,
    },
    isCredit,
    gap
  );
  const beSlack = Math.max(strikeStep(breakeven), widthPoints * 0.15, 1);
  if (
    Math.abs(loggedWidth - widthPoints) <= Math.max(0.51, widthPoints * 0.05) &&
    Math.abs(implied - breakeven) <= beSlack
  ) {
    return oriented;
  }
  const put: VerticalShape = isCredit
    ? {
        optionType: "Put",
        shortStrike: snapListedStrike(breakeven + gap),
        longStrike: 0,
      }
    : {
        optionType: "Put",
        longStrike: snapListedStrike(breakeven + gap),
        shortStrike: 0,
      };
  const call: VerticalShape = isCredit
    ? {
        optionType: "Call",
        shortStrike: snapListedStrike(breakeven - gap),
        longStrike: 0,
      }
    : {
        optionType: "Call",
        longStrike: snapListedStrike(breakeven - gap),
        shortStrike: 0,
      };
  if (isCredit) {
    put.longStrike = snapListedStrike(put.shortStrike - widthPoints);
    call.longStrike = snapListedStrike(call.shortStrike + widthPoints);
  } else {
    put.shortStrike = snapListedStrike(put.longStrike - widthPoints);
    call.shortStrike = snapListedStrike(call.longStrike + widthPoints);
  }

  const usable = [put, call].filter((shape) => {
    if (!(shape.shortStrike > 0) || !(shape.longStrike > 0)) return false;
    if (shape.shortStrike === shape.longStrike) return false;
    const width = Math.abs(shape.shortStrike - shape.longStrike);
    return Math.abs(width - widthPoints) <= Math.max(1, widthPoints * 0.05);
  });
  if (!usable.length) return legs;

  usable.sort((left, right) => {
    const leftErr = Math.abs(impliedBreakeven(left, isCredit, gap) - breakeven);
    const rightErr = Math.abs(impliedBreakeven(right, isCredit, gap) - breakeven);
    if (leftErr !== rightErr) return leftErr - rightErr;
    const logged = shortLeg.optionType;
    if (left.optionType === logged && right.optionType !== logged) return -1;
    if (right.optionType === logged && left.optionType !== logged) return 1;
    return 0;
  });

  const best = usable[0]!;
  const strikesMatch =
    shortLeg.strike === best.shortStrike &&
    longLeg.strike === best.longStrike &&
    shortLeg.optionType === best.optionType &&
    longLeg.optionType === best.optionType;
  if (strikesMatch && !swapSides) return oriented;

  return oriented.map((leg) => {
    if (leg === shortLeg) {
      return {
        ...leg,
        strike: best.shortStrike,
        optionType: best.optionType,
      };
    }
    if (leg === longLeg) {
      return {
        ...leg,
        strike: best.longStrike,
        optionType: best.optionType,
      };
    }
    return leg;
  });
}

/** Copy of the trade whose vertical strikes match the saved broker payoff. */
export function withReconciledVerticalStrikes(trade: JournalTrade): JournalTrade {
  const meta = trade.optionsMeta;
  if (!meta?.legs.length) return trade;
  const lot = sharesPerOptionLot(
    optionUnderlyingSymbol(trade.ticker, {
      spot: meta.spotAtEntry,
      strikes: meta.legs.map((leg) => leg.strike),
    }),
    normalizeListingMarket(trade.listingMarket ?? "IN_NSE")
  );
  if (lot == null || !(lot > 0)) return trade;

  const counted = meta.legs.map((leg) => ({
    ...leg,
    quantity: optionsLotCount(leg.quantity, lot),
  }));
  const reconciled = reconcileVerticalLegStrikes(trade, counted, lot);
  let changed = false;
  const legs = meta.legs.map((leg, index) => {
    const next = reconciled[index];
    if (!next) return leg;
    if (
      next.strike === leg.strike &&
      next.optionType === leg.optionType &&
      next.side === leg.side
    ) {
      return leg;
    }
    changed = true;
    return {
      ...leg,
      strike: next.strike,
      optionType: next.optionType,
      side: next.side,
    };
  });

  const short = legs.find((leg) => leg.side === "Short");
  const long = legs.find((leg) => leg.side === "Long");
  const isCredit =
    short != null &&
    long != null &&
    money(short.entryPremium - long.entryPremium) > 0;
  const isPut = (short?.optionType ?? long?.optionType ?? legs[0]?.optionType) === "Put";
  const templateId = verticalTemplate(isCredit, isPut);
  const strategyName = VERTICAL_STRATEGY_NAME[templateId];
  const knownNames = new Set(Object.values(VERTICAL_STRATEGY_NAME));
  const strategy = knownNames.has(trade.strategy) ? strategyName : trade.strategy;
  if (
    !changed &&
    strategy === trade.strategy &&
    templateId === meta.templateId
  ) {
    return trade;
  }

  return {
    ...trade,
    strategy,
    optionsMeta: {
      ...meta,
      templateId: templateId as OptionsTemplateId,
      legs,
    },
  };
}
