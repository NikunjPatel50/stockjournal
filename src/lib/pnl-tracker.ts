export type PnlCategory = "options" | "equity";

export type PnlTrade = {
  id: string;
  date: string;
  category: PnlCategory;
  instrument: string;
  pnl: number;
  note: string;
  /** Money put into the trade. Null until it is entered. Return is P&L ÷ this amount. */
  capital: number | null;
  /** Shares / lots (options use the same field). */
  quantity: number | null;
  entryPrice: number | null;
  exitPrice: number | null;
  /** Calendar day the position was closed (YYYY-MM-DD). Null while open. */
  exitDate: string | null;
};

export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function deployedCapitalFromLegs(
  quantity: number | null | undefined,
  entryPrice: number | null | undefined
): number | null {
  if (
    quantity == null ||
    entryPrice == null ||
    !Number.isFinite(quantity) ||
    !Number.isFinite(entryPrice) ||
    quantity <= 0 ||
    entryPrice <= 0
  ) {
    return null;
  }
  return roundMoney(quantity * entryPrice);
}

export function pnlFromLegs(
  quantity: number | null | undefined,
  entryPrice: number | null | undefined,
  exitPrice: number | null | undefined
): number | null {
  const capital = deployedCapitalFromLegs(quantity, entryPrice);
  if (capital == null || exitPrice == null || !Number.isFinite(exitPrice) || exitPrice < 0) {
    return null;
  }
  return roundMoney(quantity! * (exitPrice - entryPrice!));
}

/** Effective deployed capital (computed legs override legacy `capital`). */
export function tradeDeployedCapital(trade: PnlTrade): number | null {
  return deployedCapitalFromLegs(trade.quantity, trade.entryPrice) ?? trade.capital;
}

/** Open leg: qty and entry set, no exit yet (unrealized; P&L booked on close). */
export function isPnlTradeOpen(trade: PnlTrade) {
  const legs =
    trade.quantity != null &&
    trade.quantity > 0 &&
    trade.entryPrice != null &&
    trade.entryPrice > 0;
  return legs && trade.exitPrice == null;
}

export function isPnlTradeClosed(trade: PnlTrade) {
  return !isPnlTradeOpen(trade);
}

/** Trading days held from entry through exit (inclusive). */
export function pnlTradeHoldDays(trade: PnlTrade, holidays: MarketHoliday[]) {
  if (isPnlTradeOpen(trade)) return null;
  const exit = trade.exitDate ?? trade.date;
  if (exit < trade.date) return null;
  return tradingDaysOpenCount(trade.date, exit, holidays);
}

/** Trading days from entry through as-of (inclusive); skips weekends and holidays. */
export function tradingDaysOpenCount(
  entryDate: string,
  asOfDate: string,
  holidays: MarketHoliday[]
) {
  if (entryDate > asOfDate) return 0;
  const closed = new Set(holidays.map((holiday) => holiday.date));
  let count = 0;
  let cursor = entryDate;
  while (cursor <= asOfDate) {
    const weekday = parseYmd(cursor).getDay();
    if (weekday !== 0 && weekday !== 6 && !closed.has(cursor)) count += 1;
    if (cursor === asOfDate) break;
    cursor = addDays(cursor, 1);
  }
  return count;
}

export type MarketHoliday = { date: string; name: string };

export type PnlTrackerState = {
  holidays: MarketHoliday[];
  trades: PnlTrade[];
};

export const PNL_TRACKER_YEARS = [2026, 2027, 2028, 2029, 2030] as const;

export const PNL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const PNL_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const PNL_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DEFAULT_MARKET_HOLIDAYS: MarketHoliday[] = [
  { date: "2026-01-15", name: "Maharashtra municipal elections" },
  { date: "2026-01-26", name: "Republic Day" },
  { date: "2026-03-03", name: "Holi" },
  { date: "2026-03-26", name: "Shri Ram Navami" },
  { date: "2026-03-31", name: "Shri Mahavir Jayanti" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-04-14", name: "Dr. Baba Saheb Ambedkar Jayanti" },
  { date: "2026-05-01", name: "Maharashtra Day" },
  { date: "2026-05-28", name: "Bakri Id" },
  { date: "2026-06-26", name: "Muharram" },
  { date: "2026-09-14", name: "Ganesh Chaturthi" },
  { date: "2026-10-02", name: "Mahatma Gandhi Jayanti" },
  { date: "2026-10-20", name: "Dussehra" },
  { date: "2026-11-10", name: "Diwali – Balipratipada" },
  { date: "2026-11-24", name: "Guru Nanak Jayanti" },
  { date: "2026-12-25", name: "Christmas" },
  { date: "2027-01-26", name: "Republic Day – tentative" },
  { date: "2027-03-10", name: "Id-ul-Fitr – tentative" },
  { date: "2027-03-22", name: "Holi – tentative" },
  { date: "2027-03-26", name: "Good Friday – tentative" },
  { date: "2027-04-14", name: "Dr. Baba Saheb Ambedkar Jayanti – tentative" },
  { date: "2027-04-15", name: "Shri Ram Navami – tentative" },
  { date: "2027-04-19", name: "Shri Mahavir Jayanti – tentative" },
  { date: "2027-05-17", name: "Bakri Id – tentative" },
  { date: "2027-06-16", name: "Muharram – tentative" },
  { date: "2027-10-29", name: "Diwali – Laxmi Pujan – tentative" },
];

export function ensureDefaultHolidays(holidays: MarketHoliday[]) {
  const byDate = new Map(holidays.map((holiday) => [holiday.date, holiday]));
  for (const holiday of DEFAULT_MARKET_HOLIDAYS) {
    if (!byDate.has(holiday.date)) byDate.set(holiday.date, { ...holiday });
  }
  return [...byDate.values()].sort((left, right) => left.date.localeCompare(right.date));
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

export function defaultPnlTrackerState(): PnlTrackerState {
  return {
    holidays: DEFAULT_MARKET_HOLIDAYS.map((holiday) => ({ ...holiday })),
    trades: [],
  };
}

export function pnlStorageKey(userId: string) {
  return `pnl-tracker-app-v2:${userId}`;
}

function sameTradeFields(left: PnlTrade, right: PnlTrade) {
  return (
    left.date === right.date &&
    left.category === right.category &&
    left.instrument === right.instrument &&
    left.pnl === right.pnl &&
    left.note === right.note &&
    left.capital === right.capital &&
    left.quantity === right.quantity &&
    left.entryPrice === right.entryPrice &&
    left.exitPrice === right.exitPrice &&
    left.exitDate === right.exitDate
  );
}

/**
 * Ensures every PnlTrade in the list has a unique `id`.
 * Collapses exact duplicates and prefers the closed leg when an open/closed
 * snapshot pair shares the same id; disambiguates any remaining collisions.
 */
export function dedupePnlTrades(trades: PnlTrade[]): PnlTrade[] {
  const byId = new Map<string, PnlTrade>();
  const extras: PnlTrade[] = [];

  for (const trade of trades) {
    const existing = byId.get(trade.id);
    if (!existing) {
      byId.set(trade.id, trade);
      continue;
    }
    if (sameTradeFields(existing, trade)) continue;

    const sameInstrumentDay =
      existing.date === trade.date &&
      existing.category === trade.category &&
      existing.instrument === trade.instrument;
    if (sameInstrumentDay) {
      const existingOpen = isPnlTradeOpen(existing);
      const nextOpen = isPnlTradeOpen(trade);
      if (existingOpen !== nextOpen) {
        if (!nextOpen) byId.set(trade.id, trade);
        continue;
      }
    }

    extras.push(trade);
  }

  if (extras.length === 0) return [...byId.values()];

  const result = [...byId.values()];
  const usedIds = new Set(byId.keys());
  for (const trade of extras) {
    let suffix = 2;
    let candidate = `${trade.id}-${suffix}`;
    while (usedIds.has(candidate)) {
      suffix += 1;
      candidate = `${trade.id}-${suffix}`;
    }
    usedIds.add(candidate);
    result.push({ ...trade, id: candidate });
  }
  return result;
}

export function loadPnlTrackerState(userId: string): PnlTrackerState {
  if (typeof window === "undefined") return defaultPnlTrackerState();
  try {
    const raw = JSON.parse(window.localStorage.getItem(pnlStorageKey(userId)) || "null");
    if (!raw) return defaultPnlTrackerState();
    return {
      holidays: ensureDefaultHolidays(Array.isArray(raw.holidays) ? raw.holidays : []),
      trades: dedupePnlTrades(Array.isArray(raw.trades) ? raw.trades : []),
    };
  } catch {
    return defaultPnlTrackerState();
  }
}

export function savePnlTrackerState(userId: string, state: PnlTrackerState) {
  window.localStorage.setItem(pnlStorageKey(userId), JSON.stringify(state));
}

export function parseYmd(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toYmd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function addDays(value: string, days: number) {
  const date = parseYmd(value);
  date.setDate(date.getDate() + days);
  return toYmd(date);
}

export function mondayOf(value: string) {
  const date = parseYmd(value);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toYmd(date);
}

export function shortDate(value: string) {
  const date = parseYmd(value);
  return `${String(date.getDate()).padStart(2, "0")} ${PNL_MONTHS_SHORT[date.getMonth()]}`;
}

export function longDate(value: string) {
  const date = parseYmd(value);
  return `${PNL_DAYS[date.getDay()].slice(0, 3)} ${String(date.getDate()).padStart(2, "0")} ${PNL_MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function tradingDaysOf(year: number, holidays: MarketHoliday[]) {
  const closed = new Set(holidays.map((holiday) => holiday.date));
  const days: string[] = [];
  for (let date = new Date(year, 0, 1); date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
    const weekday = date.getDay();
    if (weekday === 0 || weekday === 6) continue;
    const key = toYmd(date);
    if (!closed.has(key)) days.push(key);
  }
  return days;
}

export function tradesOn(trades: PnlTrade[], date: string) {
  return trades.filter((trade) => trade.date === date);
}

/** Still-open legs entered on or before `asOfDate`. */
export function openTradesAsOf(trades: PnlTrade[], asOfDate: string) {
  return trades.filter(
    (trade) => isPnlTradeOpen(trade) && trade.date <= asOfDate
  );
}

/** Closed legs booked on `date` (exit day; falls back to entry day when `exitDate` is missing). */
export function closedTradesOn(trades: PnlTrade[], date: string) {
  return trades.filter((trade) => {
    if (!isPnlTradeClosed(trade)) return false;
    if (trade.exitDate) return trade.exitDate === date;
    return trade.date === date;
  });
}

/** Whether the day view has open carry-forward and/or closed P&L for this date. */
export function dayViewTradeCount(trades: PnlTrade[], date: string) {
  return openTradesAsOf(trades, date).length + closedTradesOn(trades, date).length;
}

export function tradesIn(trades: PnlTrade[], dates: string[]) {
  const set = new Set(dates);
  return trades.filter((trade) => set.has(trade.date));
}

export function sumPnl(trades: PnlTrade[], category: "all" | PnlCategory = "all") {
  return trades
    .filter((trade) => category === "all" || trade.category === category)
    .reduce((total, trade) => total + trade.pnl, 0);
}

export function sumCapitalDeployed(trades: PnlTrade[], category: "all" | PnlCategory = "all") {
  return trades
    .filter((trade) => category === "all" || trade.category === category)
    .reduce((total, trade) => {
      const capital = tradeDeployedCapital(trade);
      return capital != null && capital > 0 ? total + capital : total;
    }, 0);
}

export function sumPnlOnDeployedCapital(trades: PnlTrade[], category: "all" | PnlCategory = "all") {
  return trades
    .filter((trade) => {
      if (category !== "all" && trade.category !== category) return false;
      const capital = tradeDeployedCapital(trade);
      return capital != null && capital > 0;
    })
    .reduce((total, trade) => total + trade.pnl, 0);
}

export function tradeResult(pnl: number) {
  if (pnl > 0) return "win" as const;
  if (pnl < 0) return "loss" as const;
  return "flat" as const;
}

export function tradeResultLabel(pnl: number) {
  const result = tradeResult(pnl);
  return result === "win" ? "Win" : result === "loss" ? "Loss" : "Even";
}

/** This trade's P&L as a share of the day's net P&L. */
export function formatDayPnlShare(tradePnl: number, dayTotal: number) {
  if (dayTotal === 0) return "–";
  const share = (tradePnl / dayTotal) * 100;
  const sign = share > 0 ? "+" : "";
  return `${sign}${share.toFixed(0)}%`;
}

/** Starting equity book (₹1 lakh); wins/losses compound into the next trade's return %. */
export const EQUITY_STARTING_CAPITAL = 100_000;

export type EquityTradeLedgerRow = {
  equityBefore: number;
  equityAfter: number;
  tradeReturnPct: number;
};

export function sortedEquityTrades(trades: PnlTrade[]) {
  return [...trades]
    .filter((trade) => trade.category === "equity")
    .sort((left, right) => left.date.localeCompare(right.date) || left.id.localeCompare(right.id));
}

export function buildEquityReturnLedger(trades: PnlTrade[]) {
  const ledger = new Map<string, EquityTradeLedgerRow>();
  let equity = EQUITY_STARTING_CAPITAL;
  for (const trade of sortedEquityTrades(trades)) {
    const equityBefore = equity;
    const tradeReturnPct = equityBefore > 0 ? (trade.pnl / equityBefore) * 100 : 0;
    const equityAfter = equityBefore + trade.pnl;
    ledger.set(trade.id, { equityBefore, equityAfter, tradeReturnPct });
    equity = equityAfter;
  }
  return ledger;
}

export function equityBookBalance(trades: PnlTrade[]) {
  return EQUITY_STARTING_CAPITAL + sumPnl(sortedEquityTrades(trades));
}

export function equityCumulativeReturnPct(trades: PnlTrade[]) {
  const equityTrades = sortedEquityTrades(trades);
  if (!equityTrades.length) return null;
  return (sumPnl(equityTrades) / EQUITY_STARTING_CAPITAL) * 100;
}

export function equityBaseBeforeFirstTrade(allTrades: PnlTrade[], scopedEquityTrades: PnlTrade[]) {
  const first = sortedEquityTrades(scopedEquityTrades)[0];
  if (!first) return EQUITY_STARTING_CAPITAL;
  let equity = EQUITY_STARTING_CAPITAL;
  for (const trade of sortedEquityTrades(allTrades)) {
    if (trade.id === first.id) break;
    equity += trade.pnl;
  }
  return equity;
}

export function equityScopedPeriodReturnPct(allTrades: PnlTrade[], scopedEquityTrades: PnlTrade[]) {
  if (!scopedEquityTrades.length) return null;
  const base = equityBaseBeforeFirstTrade(allTrades, scopedEquityTrades);
  if (base <= 0) return null;
  return (sumPnl(scopedEquityTrades) / base) * 100;
}

/** ₹1L book after applying every equity trade in scope (wins and losses). */
export function equityBookEndForScope(allTrades: PnlTrade[], scopedEquityTrades: PnlTrade[]) {
  if (!scopedEquityTrades.length) return null;
  const base = equityBaseBeforeFirstTrade(allTrades, scopedEquityTrades);
  return base + sumPnl(scopedEquityTrades);
}

export function formatSignedPercent(percent: number, digits = 1) {
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(digits)}%`;
}

export function tradeReturnDisplay(trade: PnlTrade, ledger: Map<string, EquityTradeLedgerRow>) {
  if (trade.category === "equity") {
    const row = ledger.get(trade.id);
    return row ? formatSignedPercent(row.tradeReturnPct) : "–";
  }
  const deployed = tradeDeployedCapital(trade);
  if (deployed != null && deployed > 0) {
    return formatSignedPercent((trade.pnl / deployed) * 100);
  }
  return "–";
}

export function formatInr(value: number) {
  return inr.format(value);
}

export function pnlClass(value: number) {
  return value >= 0 ? "pos" : "neg";
}

export function currentTrackerYear() {
  const year = new Date().getFullYear();
  return (PNL_TRACKER_YEARS as readonly number[]).includes(year)
    ? year
    : PNL_TRACKER_YEARS[0];
}

export function tradeEdge(trades: PnlTrade[]) {
  const closed = trades.filter((trade) => trade.pnl !== 0);
  const grossProfit = closed.filter((trade) => trade.pnl > 0).reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = Math.abs(closed.filter((trade) => trade.pnl < 0).reduce((sum, trade) => sum + trade.pnl, 0));
  const winners = closed.filter((trade) => trade.pnl > 0);
  const losers = closed.filter((trade) => trade.pnl < 0);
  const avgWin = winners.length ? grossProfit / winners.length : 0;
  const avgLoss = losers.length ? grossLoss / losers.length : 0;
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Number.POSITIVE_INFINITY : null;
  const payoff = avgLoss > 0 ? avgWin / avgLoss : winners.length && !losers.length ? Number.POSITIVE_INFINITY : null;
  const expectancy = closed.length ? sumPnl(closed) / closed.length : null;
  const hitRate = closed.length ? winners.length / closed.length : null;
  return {
    profitFactor,
    payoff,
    expectancy,
    hitRate,
    grossProfit,
    grossLoss,
    avgWin,
    avgLoss,
    winners: winners.length,
    losers: losers.length,
    closedCount: closed.length,
  };
}

export function formatProfitFactor(value: number | null) {
  if (value == null) return "–";
  if (!Number.isFinite(value)) return "∞";
  if (value >= 99) return "99+";
  return value.toFixed(2);
}

export function formatPayoff(value: number | null) {
  if (value == null) return "–";
  if (!Number.isFinite(value)) return "∞";
  return `${value.toFixed(2)}×`;
}

type PeriodBucket = { key: string; total: number; count: number };

export function periodInsights(buckets: PeriodBucket[], _totalNet: number, tradeCount: number) {
  const active = buckets.filter((bucket) => bucket.count > 0);
  if (!active.length) {
    return {
      range: null as number | null,
      momentum: null as number | null,
      pace: null as number | null,
      activeCount: 0,
      best: null as PeriodBucket | null,
      worst: null as PeriodBucket | null,
      latest: null as PeriodBucket | null,
      prior: null as PeriodBucket | null,
    };
  }
  const best = active.reduce((left, right) => (right.total > left.total ? right : left));
  const worst = active.reduce((left, right) => (right.total < left.total ? right : left));
  const range = best.total - worst.total;
  const sorted = [...active].sort((left, right) => left.key.localeCompare(right.key));
  const latest = sorted[sorted.length - 1];
  const prior = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  const momentum = prior ? latest.total - prior.total : null;
  const pace = tradeCount / active.length;
  return {
    range,
    momentum,
    pace,
    activeCount: active.length,
    best,
    worst,
    latest,
    prior,
  };
}
