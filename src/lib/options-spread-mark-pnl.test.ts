import { describe, expect, it } from "vitest";
import type { JournalTrade } from "@/lib/journal-types";
import { setOptionLegMarks } from "@/lib/option-chain-marks";
import {
  optionsExitMarksIncomplete,
  optionsPositionProfit,
  optionsTargetStopProgress,
} from "@/lib/options-spread-mark";

function titanTrade(): JournalTrade {
  return {
    id: "titan",
    ticker: "TITAN",
    assetClass: "Options",
    direction: "Long",
    status: "Closed",
    outcome: "Win",
    strategy: "Bull Call Spread",
    tags: [],
    entryDate: "2026-11-04T09:30:00",
    exitDate: "2026-11-06T15:20:00",
    entryPrice: 15,
    exitPrice: 118.05,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    pnl: 18033.75,
    roi: 687,
    holdTimeHours: 48,
    riskReward: "1:0.18",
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
      spotAtEntry: 4672.5,
      exitMarked: true,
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
          exitPremium: 139.4,
        },
        {
          id: "short",
          side: "Short",
          optionType: "Call",
          strike: 5080,
          expiry: "2026-11-23",
          quantity: 1,
          entryPremium: 21.35,
          exitPremium: 21.35,
        },
      ],
    },
  };
}

describe("TITAN closed vertical P&L", () => {
  it("treats a frozen long-only close as incomplete", () => {
    expect(optionsExitMarksIncomplete(titanTrade())).toBe(true);
  });

  it("matches the broker book: 4900/5000 at 139.40 and 21.35 with 5000 avg 83", () => {
    setOptionLegMarks([
      {
        symbol: "TITAN",
        expiry: "2026-11-23",
        strike: 4900,
        optionType: "Call",
        ltp: 139.4,
        close: 141.95,
      },
      {
        symbol: "TITAN",
        expiry: "2026-11-23",
        strike: 5000,
        optionType: "Call",
        ltp: 21.35,
        close: 83,
      },
    ]);
    const pnl = optionsPositionProfit(titanTrade(), 4672.5);
    expect(pnl).toBe(7245);
  });
});

function muthootTrade(): JournalTrade {
  return {
    id: "muthoot",
    ticker: "MUTHOOTFIN",
    assetClass: "Options",
    direction: "Short",
    status: "Active",
    outcome: "Breakeven",
    strategy: "Bull Put Spread",
    tags: [],
    entryDate: "2026-10-30T09:30:00",
    exitDate: "",
    entryPrice: 44.35,
    exitPrice: 0,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    pnl: 0,
    roi: 0,
    holdTimeHours: 0,
    riskReward: "1:0.12",
    plannedRisk: 1526.25,
    realizedRisk: 0,
    mindset: 0,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    optionsMeta: {
      templateId: "bull_put_spread",
      maxRisk: 1526.25,
      spotAtEntry: 2674.7,
      payoff: {
        maxProfit: 12223.75,
        maxLoss: 1526.25,
        breakevens: [2856],
      },
      legs: [
        {
          id: "long",
          side: "Long",
          optionType: "Put",
          strike: 2850,
          expiry: "2026-11-23",
          quantity: 1,
          entryPremium: 19.85,
          exitPremium: 0,
        },
        {
          id: "short",
          side: "Short",
          optionType: "Put",
          strike: 2900,
          expiry: "2026-11-23",
          quantity: 1,
          entryPremium: 64.2,
          exitPremium: 0,
        },
      ],
    },
  };
}

describe("MUTHOOTFIN defined vertical P&L", () => {
  it("does not mark a 50-wide put credit past max loss on below-intrinsic quotes", () => {
    setOptionLegMarks(
      [
        {
          symbol: "MUTHOOTFIN",
          expiry: "2026-11-23",
          strike: 2850,
          optionType: "Put",
          ltp: 14.3,
          close: 20,
        },
        {
          symbol: "MUTHOOTFIN",
          expiry: "2026-11-23",
          strike: 2900,
          optionType: "Put",
          ltp: 85,
          close: 70,
        },
      ],
      [{ symbol: "MUTHOOTFIN", ltp: 2674.7, close: 2680 }]
    );
    const pnl = optionsPositionProfit(muthootTrade(), 2674.7);
    expect(pnl).not.toBeNull();
    expect(pnl!).toBeGreaterThanOrEqual(-1650);
    expect(pnl!).toBeLessThan(0);
    expect(pnl!).toBeGreaterThan(-3000);
  });
});

function drreddyInvertedBullPut(): JournalTrade {
  return {
    id: "drreddy-bps",
    ticker: "DRREDDY",
    assetClass: "Options",
    direction: "Short",
    status: "Active",
    outcome: "Breakeven",
    strategy: "Bull Put Spread",
    tags: [],
    entryDate: "2026-11-09T09:30:00",
    exitDate: "",
    entryPrice: 1.55,
    exitPrice: 0,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    pnl: 0,
    roi: 0,
    holdTimeHours: 0,
    riskReward: "1:0.18",
    plannedRisk: 0,
    realizedRisk: 0,
    mindset: 0,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    optionsMeta: {
      templateId: "bull_put_spread",
      spotAtEntry: 1386.5,
      payoff: {
        maxProfit: 8.45,
        maxLoss: 1.55,
        breakevens: [1452],
      },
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
  };
}

describe("DRREDDY inverted bull-put marks", () => {
  it("keeps the broker's last prices when they are below intrinsic", () => {
    setOptionLegMarks(
      [
        {
          symbol: "DRREDDY",
          expiry: "2026-11-23",
          strike: 1450,
          optionType: "Put",
          ltp: 4.15,
          close: 5.2,
        },
        {
          symbol: "DRREDDY",
          expiry: "2026-11-23",
          strike: 1460,
          optionType: "Put",
          ltp: 6.1,
          close: 6.75,
        },
      ],
      [{ symbol: "DRREDDY", ltp: 1386.5, close: 1386.5 }]
    );
    const trade = drreddyInvertedBullPut();
    const pnl = optionsPositionProfit(trade, 1386.5);
    const progress = optionsTargetStopProgress(trade, 1386.5);
    expect(pnl).toBe(-250);
    expect(progress.atTarget).toBe(false);
    expect(progress.stopPct).toBeLessThan(40);
  });
});
