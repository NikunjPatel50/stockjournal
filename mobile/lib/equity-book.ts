import type { PnlEntry } from "@/lib/account-data";
import { tradeDeployedCapital } from "@/lib/pnl-tracker";

export const EQUITY_STARTING_CAPITAL = 100_000;

export type EquityTradeLedgerRow = {
  equityBefore: number;
  equityAfter: number;
  tradeReturnPct: number;
};

function sumPnl(entries: PnlEntry[], category: "all" | "options" | "equity" = "all") {
  return entries
    .filter((entry) => category === "all" || entry.category === category)
    .reduce((total, entry) => total + entry.pnl, 0);
}

export function sortedEquityTrades(entries: PnlEntry[]) {
  return [...entries]
    .filter((entry) => entry.category === "equity")
    .sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));
}

export function buildEquityReturnLedger(entries: PnlEntry[]) {
  const ledger = new Map<string, EquityTradeLedgerRow>();
  let equity = EQUITY_STARTING_CAPITAL;
  for (const entry of sortedEquityTrades(entries)) {
    const equityBefore = equity;
    const tradeReturnPct = equityBefore > 0 ? (entry.pnl / equityBefore) * 100 : 0;
    const equityAfter = equityBefore + entry.pnl;
    ledger.set(entry.id, { equityBefore, equityAfter, tradeReturnPct });
    equity = equityAfter;
  }
  return ledger;
}

export function equityBookBalance(entries: PnlEntry[]) {
  return EQUITY_STARTING_CAPITAL + sumPnl(sortedEquityTrades(entries));
}

export function equityCumulativeReturnPct(entries: PnlEntry[]) {
  const equityTrades = sortedEquityTrades(entries);
  if (!equityTrades.length) return null;
  return (sumPnl(equityTrades) / EQUITY_STARTING_CAPITAL) * 100;
}

export function equityBaseBeforeFirstTrade(allEntries: PnlEntry[], scopedEquity: PnlEntry[]) {
  const first = sortedEquityTrades(scopedEquity)[0];
  if (!first) return EQUITY_STARTING_CAPITAL;
  let equity = EQUITY_STARTING_CAPITAL;
  for (const entry of sortedEquityTrades(allEntries)) {
    if (entry.id === first.id) break;
    equity += entry.pnl;
  }
  return equity;
}

export function equityScopedPeriodReturnPct(allEntries: PnlEntry[], scopedEquity: PnlEntry[]) {
  if (!scopedEquity.length) return null;
  const base = equityBaseBeforeFirstTrade(allEntries, scopedEquity);
  if (base <= 0) return null;
  return (sumPnl(scopedEquity) / base) * 100;
}

export function equityBookEndForScope(allEntries: PnlEntry[], scopedEquity: PnlEntry[]) {
  if (!scopedEquity.length) return null;
  const base = equityBaseBeforeFirstTrade(allEntries, scopedEquity);
  return base + sumPnl(scopedEquity);
}

export function formatSignedPercent(percent: number, digits = 1) {
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(digits)}%`;
}

export function tradeResultLabel(pnl: number) {
  if (pnl > 0) return "Win";
  if (pnl < 0) return "Loss";
  return "Even";
}

export function sumCapitalDeployed(entries: PnlEntry[], category: "all" | "options" | "equity" = "all") {
  return entries
    .filter((entry) => category === "all" || entry.category === category)
    .reduce((total, entry) => {
      const capital = tradeDeployedCapital(entry);
      return capital != null && capital > 0 ? total + capital : total;
    }, 0);
}

export function formatDayPnlShare(tradePnl: number, dayTotal: number) {
  if (dayTotal === 0) return "–";
  const share = (tradePnl / dayTotal) * 100;
  const sign = share > 0 ? "+" : "";
  return `${sign}${share.toFixed(0)}%`;
}

export function tradeReturnDisplay(entry: PnlEntry, ledger: Map<string, EquityTradeLedgerRow>) {
  if (entry.category === "equity") {
    const row = ledger.get(entry.id);
    return row ? formatSignedPercent(row.tradeReturnPct) : "–";
  }
  const deployed = tradeDeployedCapital(entry);
  if (deployed != null && deployed > 0) {
    return formatSignedPercent((entry.pnl / deployed) * 100);
  }
  return "–";
}