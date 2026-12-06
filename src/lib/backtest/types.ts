export const BACKTEST_UNDERLYINGS = [
  "NIFTY",
  "BANKNIFTY",
  "FINNIFTY",
  "SENSEX",
  "MIDCPNIFTY",
] as const;

export type BacktestUnderlying = (typeof BACKTEST_UNDERLYINGS)[number];

export type OptionRight = "CE" | "PE";
export type LegAction = "BUY" | "SELL";
export type ExpiryCycle = "weekly" | "monthly";
export type ExpirySlot = "current" | "next" | "far";
export type StrikeMode = "offset" | "premium" | "delta";
export type RiskMode = "points" | "premium_pct" | "combined_pct";
export type ExitReason =
  | "sl"
  | "target"
  | "trailing"
  | "combined_sl"
  | "combined_target"
  | "time"
  | "expiry";

export type StrikeRule =
  | { mode: "offset"; offset: number }
  | { mode: "premium"; target: number }
  | { mode: "delta"; target: number };

export type BacktestLeg = {
  id: string;
  action: LegAction;
  optionType: OptionRight;
  strike: StrikeRule;
  lots: number;
  expiry: ExpirySlot;
};

export type BacktestStrategyConfig = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  underlying: BacktestUnderlying;
  expiryCycle: ExpiryCycle;
  startDate: string;
  endDate: string;
  capital: number;
  sizing: {
    mode: "lots" | "capital_pct";
    lots: number;
    capitalPct: number;
  };
  legs: BacktestLeg[];
  entry: {
    time: string;
    /** 1 = Monday … 5 = Friday */
    days: number[];
    expiryDay: "any" | "expiry" | "non_expiry";
  };
  exit: {
    time: string;
    stopLoss: { enabled: boolean; mode: RiskMode; value: number };
    target: { enabled: boolean; mode: RiskMode; value: number };
    trailing: {
      enabled: boolean;
      activateAfter: number;
      trailBy: number;
    };
    combinedSl: { enabled: boolean; value: number };
    combinedTarget: { enabled: boolean; value: number };
  };
  reentry: { enabled: boolean; maxCount: number };
  costs: {
    brokeragePerOrder: number;
    sttPct: number;
    exchangePct: number;
    slippagePoints: number;
  };
};

export type StrategyVersion = {
  version: number;
  savedAt: string;
  config: BacktestStrategyConfig;
};

export type SavedStrategy = {
  config: BacktestStrategyConfig;
  version: number;
  versions: StrategyVersion[];
  createdAt: string;
  updatedAt: string;
  lastRunAt: string | null;
  lastNetPnl: number | null;
};

export type BacktestTradeLeg = {
  action: LegAction;
  optionType: OptionRight;
  strike: number;
  expiry: string;
  lots: number;
  entryPrice: number;
  exitPrice: number;
};

export type BacktestTrade = {
  id: string;
  date: string;
  entryTime: string;
  exitTime: string;
  exitReason: ExitReason;
  reentryIndex: number;
  legs: BacktestTradeLeg[];
  grossPnl: number;
  costs: number;
  pnl: number;
  equity: number;
};

export type BacktestSummary = {
  netPnl: number;
  grossPnl: number;
  trades: number;
  winRate: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number | null;
  maxDrawdown: number;
  maxDrawdownPct: number;
  returnOnCapital: number;
  sharpe: number;
  averageDurationMinutes: number;
};

export type BacktestResult = {
  summary: BacktestSummary;
  equity: { date: string; equity: number; drawdown: number }[];
  daily: { date: string; pnl: number }[];
  monthly: { month: string; pnl: number }[];
  histogram: { label: string; count: number }[];
  trades: BacktestTrade[];
};

export type BacktestRun = {
  id: string;
  strategyId: string;
  strategyName: string;
  version: number;
  config: BacktestStrategyConfig;
  startedAt: string;
  finishedAt: string;
  result: BacktestResult;
};

export type BacktestStore = {
  strategies: SavedStrategy[];
  runs: BacktestRun[];
};

export type UnderlyingSpec = {
  id: BacktestUnderlying;
  spot: number;
  step: number;
  lot: number;
  /** 0 Sunday … 6 Saturday */
  expiryWeekday: number;
};

export const UNDERLYING_SPECS: Record<BacktestUnderlying, UnderlyingSpec> = {
  NIFTY: { id: "NIFTY", spot: 24500, step: 50, lot: 75, expiryWeekday: 4 },
  BANKNIFTY: { id: "BANKNIFTY", spot: 52000, step: 100, lot: 30, expiryWeekday: 3 },
  FINNIFTY: { id: "FINNIFTY", spot: 24000, step: 50, lot: 65, expiryWeekday: 2 },
  SENSEX: { id: "SENSEX", spot: 80000, step: 100, lot: 20, expiryWeekday: 5 },
  MIDCPNIFTY: { id: "MIDCPNIFTY", spot: 13000, step: 25, lot: 50, expiryWeekday: 1 },
};
