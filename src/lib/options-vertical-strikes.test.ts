import { describe, expect, it } from "vitest";
import type { JournalTrade } from "@/lib/journal-types";
import { optionsPositionFromTrade } from "@/lib/options-journal";
import { withReconciledVerticalStrikes } from "@/lib/options-vertical-strikes";

function trade(partial: Partial<JournalTrade> & Pick<JournalTrade, "ticker" | "optionsMeta">): JournalTrade {
  return {
    id: "t",
    assetClass: "Options",
    direction: "Short",
    status: "Active",
    outcome: "Breakeven",
    strategy: "Bull Put Spread",
    tags: [],
    entryDate: "2026-10-30T09:30:00",
    exitDate: "",
    entryPrice: 32.2,
    exitPrice: 0,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    pnl: 0,
    roi: 0,
    holdTimeHours: 0,
    riskReward: "",
    plannedRisk: 0,
    realizedRisk: 0,
    mindset: 0,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    ...partial,
  };
}

describe("withReconciledVerticalStrikes", () => {
  it("marks the short put the broker payoff identifies", () => {
    const saved = trade({
      ticker: "APOLLOHOSP",
      optionsMeta: {
        templateId: "bull_put_spread",
        maxRisk: 20975,
        spotAtEntry: 8304,
        payoff: { maxProfit: 4025, maxLoss: 20975, breakevens: [7867.8] },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Put",
            strike: 7700,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 41.7,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Put",
            strike: 7800,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 73.9,
            exitPremium: 0,
          },
        ],
      },
    });

    const next = withReconciledVerticalStrikes(saved);
    expect(next.optionsMeta?.legs.map((leg) => leg.strike)).toEqual([7700, 7900]);
    const view = optionsPositionFromTrade(saved);
    expect(view.legs.map((leg) => leg.strike)).toEqual([7700, 7900]);
    expect(view.source.optionsMeta?.legs.map((leg) => leg.strike)).toEqual([7700, 7900]);
  });

  it("leaves a vertical whose strikes already match the payoff", () => {
    const saved = trade({
      ticker: "TATAELXSI",
      optionsMeta: {
        templateId: "bull_put_spread",
        maxRisk: 11421.875,
        payoff: { maxProfit: 1078.125, maxLoss: 11421.875, breakevens: [3641.375] },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Put",
            strike: 3550,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 6.425,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Put",
            strike: 3650,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 15.05,
            exitPremium: 0,
          },
        ],
      },
    });
    expect(withReconciledVerticalStrikes(saved)).toBe(saved);
  });

  it("orients a credit bull put so the short is the higher strike", () => {
    const saved = trade({
      ticker: "DRREDDY",
      optionsMeta: {
        templateId: "bull_put_spread",
        spotAtEntry: 1386.5,
        payoff: { maxProfit: 8.45, maxLoss: 1.55, breakevens: [1452] },
        legs: [
          {
            id: "short",
            side: "Short",
            optionType: "Put",
            strike: 1450,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 6.75,
            exitPremium: 0,
          },
          {
            id: "long",
            side: "Long",
            optionType: "Put",
            strike: 1460,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 5.2,
            exitPremium: 0,
          },
        ],
      },
    });
    const next = withReconciledVerticalStrikes(saved);
    const short = next.optionsMeta?.legs.find((leg) => leg.side === "Short");
    const long = next.optionsMeta?.legs.find((leg) => leg.side === "Long");
    expect(short?.strike).toBe(1460);
    expect(long?.strike).toBe(1450);
    expect(short?.entryPremium).toBe(6.75);
    expect(next.strategy).toBe("Bull Put Spread");
  });

  it("turns a mislabeled put debit into the call vertical the payoff describes", () => {
    const saved = trade({
      ticker: "MUTHOOTFIN",
      strategy: "Bull Put Spread",
      optionsMeta: {
        templateId: "bull_put_spread",
        maxRisk: 1526.25,
        spotAtEntry: 2674.7,
        payoff: {
          maxProfit: 12223.75,
          maxLoss: 1526.25,
          breakevens: [2855.55],
        },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Put",
            strike: 2800,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 19.85,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Put",
            strike: 2750,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 14.3,
            exitPremium: 0,
          },
        ],
      },
    });

    const next = withReconciledVerticalStrikes(saved);
    expect(next.strategy).toBe("Bull Call Spread");
    expect(next.optionsMeta?.templateId).toBe("bull_call_spread");
    expect(next.optionsMeta?.legs.map((leg) => [leg.optionType, leg.strike])).toEqual([
      ["Call", 2850],
      ["Call", 2900],
    ]);
    const view = optionsPositionFromTrade(saved);
    expect(view.legs.map((leg) => [leg.type, leg.strike])).toEqual([
      ["Call", 2850],
      ["Call", 2900],
    ]);
  });

  it("rebuilds TITAN 4900/5000 even when stored max loss is 0", () => {
    const saved = trade({
      ticker: "TITAN",
      direction: "Long",
      strategy: "Bull Call Spread",
      optionsMeta: {
        templateId: "bull_call_spread",
        maxRisk: 2625,
        spotAtEntry: 4672.5,
        payoff: {
          maxProfit: 14875,
          maxLoss: 0,
          breakevens: [4915],
        },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Call",
            strike: 4980,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 36.35,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Call",
            strike: 5080,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 21.35,
            exitPremium: 0,
          },
        ],
      },
    });
    const next = withReconciledVerticalStrikes(saved);
    expect(next.optionsMeta?.legs.map((leg) => [leg.side, leg.strike])).toEqual([
      ["Long", 4900],
      ["Short", 5000],
    ]);
  });

  it("rebuilds TITAN 4900/5000 from a misread 4980/5080 payoff", () => {
    const saved = trade({
      ticker: "TITAN",
      direction: "Long",
      strategy: "Bull Call Spread",
      optionsMeta: {
        templateId: "bull_call_spread",
        maxRisk: 2625,
        spotAtEntry: 4672.5,
        payoff: {
          maxProfit: 14875,
          maxLoss: 2625,
          breakevens: [4915],
        },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Call",
            strike: 4980,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 36.35,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Call",
            strike: 5080,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 21.35,
            exitPremium: 0,
          },
        ],
      },
    });
    const next = withReconciledVerticalStrikes(saved);
    expect(next.optionsMeta?.legs.map((leg) => [leg.side, leg.strike])).toEqual([
      ["Long", 4900],
      ["Short", 5000],
    ]);
  });

  it("relabels a debit call that was saved as a bear call", () => {
    const saved = trade({
      ticker: "TITAN",
      strategy: "Bear Call Spread",
      optionsMeta: {
        templateId: "bear_call_spread",
        maxRisk: 2625,
        payoff: {
          maxProfit: 14875,
          maxLoss: 2625,
          breakevens: [3815],
        },
        legs: [
          {
            id: "short",
            side: "Short",
            optionType: "Call",
            strike: 3800,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 100,
            exitPremium: 0,
          },
          {
            id: "long",
            side: "Long",
            optionType: "Call",
            strike: 3900,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 85,
            exitPremium: 0,
          },
        ],
      },
    });

    const next = withReconciledVerticalStrikes(saved);
    expect(next.strategy).toBe("Bull Call Spread");
    expect(next.optionsMeta?.templateId).toBe("bull_call_spread");
    expect(
      next.optionsMeta?.legs.map((leg) => [leg.side, leg.optionType, leg.strike])
    ).toEqual([
      ["Long", "Call", 3800],
      ["Short", "Call", 3900],
    ]);
  });

  it("renames a debit call even when strikes already match", () => {
    const saved = trade({
      ticker: "HAL",
      strategy: "Bear Call Spread",
      optionsMeta: {
        templateId: "bear_call_spread",
        maxRisk: 2940,
        payoff: {
          maxProfit: 12060,
          maxLoss: 2940,
          breakevens: [5119.6],
        },
        legs: [
          {
            id: "long",
            side: "Long",
            optionType: "Call",
            strike: 5100,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 38.6,
            exitPremium: 0,
          },
          {
            id: "short",
            side: "Short",
            optionType: "Call",
            strike: 5200,
            expiry: "2026-11-23",
            quantity: 1,
            entryPremium: 19,
            exitPremium: 0,
          },
        ],
      },
    });

    const next = withReconciledVerticalStrikes(saved);
    expect(next.strategy).toBe("Bull Call Spread");
    expect(next.optionsMeta?.templateId).toBe("bull_call_spread");
    expect(next.optionsMeta?.legs.map((leg) => [leg.side, leg.strike])).toEqual([
      ["Long", 5100],
      ["Short", 5200],
    ]);
  });
});
