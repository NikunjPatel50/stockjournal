import { describe, expect, it } from "vitest";
import type { JournalTrade } from "@/lib/journal-types";
import { buildOptionsAnalytics } from "@/lib/options-analytics";
import {
  computeOptionsJournalSummary,
  optionsPositionFromTrade,
  withPositionPnl,
} from "@/lib/options-journal";

function trade(
  partial: Partial<JournalTrade> & Pick<JournalTrade, "id" | "ticker" | "status" | "pnl">
): JournalTrade {
  return {
    assetClass: "Options",
    direction: "Long",
    outcome: partial.pnl > 0 ? "Win" : partial.pnl < 0 ? "Loss" : "Breakeven",
    strategy: "Bull Call Spread",
    tags: [],
    entryDate: "2026-11-04T09:30:00",
    exitDate: partial.status === "Closed" ? "2026-11-06T15:20:00" : "",
    entryPrice: 15,
    exitPrice: partial.status === "Closed" ? 20 : 0,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    roi: 0,
    holdTimeHours: 0,
    riskReward: "",
    plannedRisk: 2625,
    realizedRisk: 0,
    mindset: 0,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    optionsMeta: {
      templateId: "bull_call_spread",
      maxRisk: 2625,
      exitMarked: true,
      payoff: { maxProfit: 14875, maxLoss: 2625, breakevens: [4915] },
      legs: [],
    },
    ...partial,
  };
}

describe("buildOptionsAnalytics", () => {
  it("uses corrected P&L instead of a frozen 18034 TITAN close", () => {
    const titan = optionsPositionFromTrade(
      trade({
        id: "titan",
        ticker: "TITAN",
        status: "Closed",
        pnl: 18033.75,
        optionsMeta: {
          templateId: "bull_call_spread",
          maxRisk: 2625,
          exitMarked: true,
          payoff: { maxProfit: 14875, maxLoss: 2625, breakevens: [4915] },
          legs: [],
        },
      })
    );
    const other = optionsPositionFromTrade(
      trade({ id: "other", ticker: "NIFTY", status: "Closed", pnl: 2100 })
    );
    const a = buildOptionsAnalytics(
      [titan, other],
      "all",
      (v) => String(v),
      (p) => (p.id === "titan" ? 7245 : p.pnl)
    );
    expect(a.kpis.largestWin).toBe(7245);
    expect(a.kpis.realizedPnl).toBe(9345);
    expect(a.kpis.avgWin).toBe(4672.5);
  });

  it("computes expectancy from closed trades, not open marks", () => {
    const closed = optionsPositionFromTrade(
      trade({ id: "c", ticker: "NIFTY", status: "Closed", pnl: 2000 })
    );
    const open = optionsPositionFromTrade(
      trade({ id: "o", ticker: "TITAN", status: "Active", pnl: -500 })
    );
    const a = buildOptionsAnalytics(
      [closed, open],
      "all",
      (v) => String(v),
      (p) => (p.status === "Open" ? -500 : p.pnl)
    );
    expect(a.kpis.realizedPnl).toBe(2000);
    expect(a.kpis.unrealizedPnl).toBe(-500);
    expect(a.kpis.netPnl).toBe(1500);
    expect(a.kpis.expectancy).toBe(2000);
    expect(a.kpis.wins).toBe(1);
    expect(a.kpis.openTrades).toBe(1);
  });
});

describe("dashboard / journal summary P&L", () => {
  it("does not keep a frozen 18034 TITAN close in realized P&L", () => {
    const titan = optionsPositionFromTrade(
      trade({
        id: "titan",
        ticker: "TITAN",
        status: "Closed",
        pnl: 18033.75,
      })
    );
    const marked = withPositionPnl([titan], () => 7245);
    const summary = computeOptionsJournalSummary(marked);
    expect(summary.realizedPnl).toBe(7245);
    expect(summary.totalWin).toBe(7245);
    expect(summary.winningTrades).toBe(1);
  });
});
