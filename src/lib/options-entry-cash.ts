import { normalizeListingMarket } from "@/lib/equity-listing-markets";
import type { JournalTrade } from "@/lib/journal-types";
import { optionsLotCount, sharesPerOptionLot } from "@/lib/nse-fo-lot-size";

function lotSize(trade: JournalTrade) {
  return (
    sharesPerOptionLot(
      trade.ticker,
      normalizeListingMarket(trade.listingMarket ?? "IN_NSE")
    ) ?? 1
  );
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

/** Signed rupees at entry: + credit received, − debit paid. */
export function optionsEntryNetCash(
  trade: JournalTrade,
  _spot?: number | null
): number {
  const legs = trade.optionsMeta?.legs ?? [];
  const payoff = trade.optionsMeta?.payoff;
  const lot = lotSize(trade);

  if (legs.length) {
    return roundMoney(
      legs.reduce((sum, leg) => {
        const sign = leg.side === "Short" ? 1 : -1;
        return (
          sum +
          sign * leg.entryPremium * optionsLotCount(leg.quantity, lot) * lot
        );
      }, 0)
    );
  }

  if (trade.direction === "Short") {
    if (
      payoff?.maxProfit != null &&
      !payoff.maxProfitUnlimited &&
      payoff.maxProfit > 0
    ) {
      return roundMoney(Math.abs(payoff.maxProfit));
    }
  }

  const scale = lot * Math.max(1, optionsLotCount(trade.quantity, lot));
  return roundMoney(
    trade.direction === "Short" ? trade.entryPrice * scale : -trade.entryPrice * scale
  );
}
