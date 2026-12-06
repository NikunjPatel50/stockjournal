import type { JournalTrade } from "@/lib/journal-types";
import { normalizeJournalTrade } from "@/lib/journal-types";
import { setOptionLegMarks } from "@/lib/option-chain-marks";
import type { OptionsLegMeta, OptionsTemplateId } from "@/lib/options-trade-meta";

export const LANDING_PREVIEW_USER_ID = "landing-screenshot-preview";

let landingFixtureActive = false;

export function markLandingFixtureActive() {
  landingFixtureActive = true;
}

export function isLandingFixtureActive() {
  return landingFixtureActive;
}

function baseTrade(
  partial: Partial<JournalTrade> & Pick<JournalTrade, "id" | "ticker" | "status" | "pnl">
): JournalTrade {
  return normalizeJournalTrade({
    assetClass: "Equities",
    direction: "Long",
    outcome: partial.pnl > 0 ? "Win" : partial.pnl < 0 ? "Loss" : "Breakeven",
    strategy: "Breakout",
    tags: ["Swing"],
    entryDate: "2026-07-01T09:30:00.000Z",
    exitDate: partial.status === "Active" ? "" : "2026-07-18T10:00:00.000Z",
    entryPrice: 100,
    exitPrice: partial.status === "Active" ? 0 : 105,
    quantity: 10,
    fees: 0,
    stopLoss: 95,
    profitTarget: 115,
    roi: partial.pnl > 0 ? 5 : -3,
    holdTimeHours: partial.status === "Active" ? 72 : 120,
    riskReward: "1:2",
    plannedRisk: 500,
    realizedRisk: partial.pnl < 0 ? Math.abs(partial.pnl) : 0,
    mindset: 3,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    ...partial,
  });
}

function optionsLeg(
  partial: Omit<OptionsLegMeta, "id" | "exitPremium"> & { id: string; exitPremium?: number }
): OptionsLegMeta {
  return { exitPremium: 0, ...partial };
}

function optionsTrade(
  partial: Partial<JournalTrade> & {
    id: string;
    ticker: string;
    status: JournalTrade["status"];
    pnl: number;
    strategy: string;
    templateId: OptionsTemplateId;
    legs: OptionsLegMeta[];
    payoff?: NonNullable<JournalTrade["optionsMeta"]>["payoff"];
    exitPlan?: NonNullable<JournalTrade["optionsMeta"]>["exitPlan"];
    exitMarked?: boolean;
    lockStrikes?: boolean;
  }
): JournalTrade {
  const { templateId, legs, payoff, exitPlan, exitMarked, lockStrikes, ...rest } =
    partial;
  return baseTrade({
    assetClass: "Options",
    tags: ["Options"],
    listingMarket: "IN_NSE",
    optionsMeta: {
      templateId,
      legs,
      maxRisk: Math.abs(partial.plannedRisk ?? 5000),
      spotAtEntry: partial.entryPrice,
      payoff,
      exitPlan,
      exitMarked,
      lockStrikes,
    },
    ...rest,
  });
}

/** Representative Indian-market trades for marketing screenshots. */
export const LANDING_FIXTURE_TRADES: JournalTrade[] = [
  baseTrade({
    id: "landing-karurvysya",
    ticker: "KARURVYSYA",
    status: "Active",
    pnl: 175.08,
    entryPrice: 345,
    quantity: 20,
    entryDate: "2026-08-20T09:30:00.000Z",
    stopLoss: 330,
    profitTarget: 380,
    riskReward: "1:2.3",
  }),
  baseTrade({
    id: "landing-shantigold",
    ticker: "SHANTIGOLD",
    status: "Active",
    pnl: 42.5,
    entryPrice: 128.4,
    quantity: 50,
    entryDate: "2026-08-22T09:30:00.000Z",
  }),
  baseTrade({
    id: "landing-sonacoms",
    ticker: "SONACOMS",
    status: "Active",
    pnl: -18.2,
    entryPrice: 452.1,
    quantity: 8,
    entryDate: "2026-08-23T09:30:00.000Z",
  }),
  baseTrade({
    id: "landing-pricol",
    ticker: "PRICOL",
    status: "Active",
    pnl: 26.4,
    entryPrice: 412.8,
    quantity: 8,
    entryDate: "2026-08-21T09:30:00.000Z",
  }),
  baseTrade({
    id: "landing-rain",
    ticker: "RAIN",
    status: "Active",
    pnl: 12.75,
    entryPrice: 892.15,
    quantity: 5,
    entryDate: "2026-08-19T09:30:00.000Z",
  }),
  baseTrade({
    id: "landing-ioc",
    ticker: "IOC",
    status: "Closed",
    pnl: -1175,
    entryPrice: 168.4,
    exitPrice: 162.05,
    quantity: 200,
    exitDate: "2026-07-24T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-jkbank",
    ticker: "J&KBANK",
    status: "Closed",
    pnl: -483.2,
    entryPrice: 118.5,
    exitPrice: 112.2,
    quantity: 75,
    exitDate: "2026-07-12T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-reliance",
    ticker: "RELIANCE",
    status: "Closed",
    pnl: 289.2,
    entryPrice: 2840,
    exitPrice: 2898,
    quantity: 5,
    exitDate: "2026-06-28T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-tcs",
    ticker: "TCS",
    status: "Closed",
    pnl: 190,
    entryPrice: 3920,
    exitPrice: 4015,
    quantity: 2,
    exitDate: "2026-06-20T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-hdfcbank",
    ticker: "HDFCBANK",
    status: "Closed",
    pnl: -292.6,
    entryPrice: 1682,
    exitPrice: 1655,
    quantity: 10,
    exitDate: "2026-06-10T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-infosys",
    ticker: "INFY",
    status: "Closed",
    pnl: 156.4,
    entryPrice: 1520,
    exitPrice: 1548,
    quantity: 5,
    exitDate: "2026-05-30T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-wipro",
    ticker: "WIPRO",
    status: "Closed",
    pnl: -88.5,
    entryPrice: 245,
    exitPrice: 241,
    quantity: 20,
    exitDate: "2026-05-18T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-axisbank",
    ticker: "AXISBANK",
    status: "Closed",
    pnl: 210,
    entryPrice: 1085,
    exitPrice: 1112,
    quantity: 8,
    exitDate: "2026-05-05T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-sbin",
    ticker: "SBIN",
    status: "Closed",
    pnl: -136,
    entryPrice: 820,
    exitPrice: 798,
    quantity: 6,
    exitDate: "2026-04-22T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-bajfinance",
    ticker: "BAJFINANCE",
    status: "Closed",
    pnl: 324.8,
    entryPrice: 6850,
    exitPrice: 7012,
    quantity: 2,
    exitDate: "2026-04-10T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-maruti",
    ticker: "MARUTI",
    status: "Closed",
    pnl: -215.3,
    entryPrice: 12450,
    exitPrice: 12280,
    quantity: 1,
    exitDate: "2026-03-28T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-titan",
    ticker: "TITAN",
    status: "Closed",
    pnl: 178.9,
    entryPrice: 3420,
    exitPrice: 3498,
    quantity: 2,
    exitDate: "2026-03-15T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-asianpaint",
    ticker: "ASIANPAINT",
    status: "Closed",
    pnl: -92.4,
    entryPrice: 2890,
    exitPrice: 2855,
    quantity: 2,
    exitDate: "2026-03-02T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-itc",
    ticker: "ITC",
    status: "Closed",
    pnl: 64.2,
    entryPrice: 428,
    exitPrice: 436,
    quantity: 8,
    exitDate: "2026-02-20T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-lt",
    ticker: "LT",
    status: "Closed",
    pnl: -148.7,
    entryPrice: 3580,
    exitPrice: 3520,
    quantity: 2,
    exitDate: "2026-02-08T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-hcltech",
    ticker: "HCLTECH",
    status: "Closed",
    pnl: 112.5,
    entryPrice: 1525,
    exitPrice: 1558,
    quantity: 3,
    exitDate: "2026-01-25T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-bel",
    ticker: "BEL",
    status: "Closed",
    pnl: -76.3,
    entryPrice: 285,
    exitPrice: 278,
    quantity: 10,
    exitDate: "2026-01-12T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-coalindia",
    ticker: "COALINDIA",
    status: "Closed",
    pnl: 98.1,
    entryPrice: 412,
    exitPrice: 425,
    quantity: 7,
    exitDate: "2025-12-30T10:00:00.000Z",
  }),
  baseTrade({
    id: "landing-ongc",
    ticker: "ONGC",
    status: "Closed",
    pnl: -54.6,
    entryPrice: 268,
    exitPrice: 262,
    quantity: 9,
    exitDate: "2025-12-18T10:00:00.000Z",
  }),
  optionsTrade({
    id: "landing-opt-titan-bcs",
    ticker: "TITAN",
    status: "Active",
    pnl: 2362.5,
    direction: "Long",
    strategy: "Bull Call Spread",
    templateId: "bull_call_spread",
    entryPrice: 4672.5,
    quantity: 1,
    entryDate: "2026-11-04T03:45:00.000Z",
    plannedRisk: 2625,
    lockStrikes: true,
    riskReward: "1:5.7",
    payoff: {
      maxProfit: 14875,
      maxLoss: 2625,
      breakevens: [4915],
      pop: 20,
      riskReward: 0.18,
      fundsNeeded: 34242,
      maxProfitPct: 7,
      maxLossPct: 0,
      breakevenPct: 5.2,
    },
    exitPlan: {
      lossMultiple: 2,
      debitStopPct: 50,
      profitTargetPct: 70,
      premiumStop: 7.5,
      profitTargetPrice: 85,
      timeStopDate: "2026-11-20",
      underlyingStopBelow: 4562.02,
    },
    legs: [
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Call",
        strike: 4980,
        expiry: "2026-11-23",
        quantity: 1,
        entryPremium: 36.35,
      }),
      optionsLeg({
        id: "short",
        side: "Short",
        optionType: "Call",
        strike: 5080,
        expiry: "2026-11-23",
        quantity: 1,
        entryPremium: 21.35,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-nifty-call",
    ticker: "NIFTY",
    status: "Active",
    pnl: 2100,
    direction: "Long",
    strategy: "Long Call",
    templateId: "long_call",
    entryPrice: 24820,
    quantity: 1,
    entryDate: "2026-10-28T03:45:00.000Z",
    plannedRisk: 7800,
    riskReward: "1:1.8",
    payoff: { fundsNeeded: 38000, maxLoss: 7800 },
    legs: [
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Call",
        strike: 24900,
        expiry: "2026-11-23",
        quantity: 1,
        entryPremium: 120,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-reliance-call",
    ticker: "RELIANCE",
    status: "Active",
    pnl: 1591.9,
    direction: "Long",
    strategy: "Long Call",
    templateId: "long_call",
    entryPrice: 1384,
    quantity: 1,
    entryDate: "2026-10-22T03:45:00.000Z",
    plannedRisk: 9200,
    riskReward: "1:1.8",
    payoff: { fundsNeeded: 35000, maxLoss: 9200 },
    legs: [
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Call",
        strike: 1400,
        expiry: "2026-11-23",
        quantity: 1,
        entryPremium: 18.4,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-hdfc-call",
    ticker: "HDFCBANK",
    status: "Active",
    pnl: 1000,
    direction: "Long",
    strategy: "Long Call",
    templateId: "long_call",
    entryPrice: 992,
    quantity: 1,
    entryDate: "2026-10-20T03:45:00.000Z",
    plannedRisk: 5200,
    riskReward: "1:1.4",
    payoff: { fundsNeeded: 26810.45, maxLoss: 5200 },
    legs: [
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Call",
        strike: 1000,
        expiry: "2026-11-23",
        quantity: 1,
        entryPremium: 8,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-closed-win",
    ticker: "INFY",
    status: "Closed",
    pnl: 1286.25,
    direction: "Long",
    strategy: "Long Put",
    templateId: "long_put",
    entryPrice: 1548,
    exitPrice: 1512,
    quantity: 1,
    entryDate: "2026-09-12T03:45:00.000Z",
    exitDate: "2026-09-26T04:30:00.000Z",
    plannedRisk: 6400,
    roi: 18.4,
    exitMarked: true,
    legs: [
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Put",
        strike: 1540,
        expiry: "2026-09-30",
        quantity: 1,
        entryPremium: 42.5,
        exitPremium: 58.1,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-closed-loss-a",
    ticker: "TCS",
    status: "Closed",
    pnl: -1028.02,
    direction: "Short",
    strategy: "Bear Call Spread",
    templateId: "bear_call_spread",
    entryPrice: 3120,
    exitPrice: 3188,
    quantity: 1,
    entryDate: "2026-08-18T03:45:00.000Z",
    exitDate: "2026-09-04T04:30:00.000Z",
    plannedRisk: 9800,
    roi: -12.1,
    exitMarked: true,
    legs: [
      optionsLeg({
        id: "short",
        side: "Short",
        optionType: "Call",
        strike: 3160,
        expiry: "2026-09-24",
        quantity: 1,
        entryPremium: 21.4,
        exitPremium: 34.8,
      }),
      optionsLeg({
        id: "long",
        side: "Long",
        optionType: "Call",
        strike: 3200,
        expiry: "2026-09-24",
        quantity: 1,
        entryPremium: 9.6,
        exitPremium: 16.2,
      }),
    ],
  }),
  optionsTrade({
    id: "landing-opt-closed-loss-b",
    ticker: "SBIN",
    status: "Closed",
    pnl: -685.35,
    direction: "Short",
    strategy: "Short Put",
    templateId: "short_put",
    entryPrice: 812,
    exitPrice: 798,
    quantity: 1,
    entryDate: "2026-07-08T03:45:00.000Z",
    exitDate: "2026-07-24T04:30:00.000Z",
    plannedRisk: 7600,
    roi: -8.4,
    exitMarked: true,
    legs: [
      optionsLeg({
        id: "short",
        side: "Short",
        optionType: "Put",
        strike: 780,
        expiry: "2026-07-30",
        quantity: 1,
        entryPremium: 14.2,
        exitPremium: 22.1,
      }),
    ],
  }),
];

const LANDING_OPTION_MARKS: {
  symbol: string;
  expiry: string;
  strike: number;
  optionType: "Call" | "Put";
  ltp: number;
  close: number;
}[] = [
  { symbol: "TITAN", expiry: "2026-11-23", strike: 4980, optionType: "Call", ltp: 82.5, close: 70 },
  { symbol: "TITAN", expiry: "2026-11-23", strike: 5080, optionType: "Call", ltp: 54, close: 51.7857 },
  { symbol: "NIFTY", expiry: "2026-11-23", strike: 24900, optionType: "Call", ltp: 152.3077, close: 130.76923 },
  { symbol: "RELIANCE", expiry: "2026-11-23", strike: 1400, optionType: "Call", ltp: 21.5838, close: 19.3838 },
  { symbol: "HDFCBANK", expiry: "2026-11-23", strike: 1000, optionType: "Call", ltp: 9.53846, close: 8.56131 },
];

const LANDING_UNDERLYING_MARKS: { symbol: string; ltp: number; close: number }[] = [
  { symbol: "TITAN", ltp: 4820.7, close: 4754.61 },
  { symbol: "NIFTY", ltp: 24890, close: 24740 },
  { symbol: "RELIANCE", ltp: 1398, close: 1384 },
  { symbol: "HDFCBANK", ltp: 1004, close: 992 },
];

export function seedLandingOptionMarks() {
  setOptionLegMarks(LANDING_OPTION_MARKS, LANDING_UNDERLYING_MARKS);
}
