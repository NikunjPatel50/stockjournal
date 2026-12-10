import type { PnlEntry } from "@/lib/account-data";

export type MarketHoliday = { date: string; name: string };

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
];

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

export function tradeDeployedCapital(trade: PnlEntry): number | null {
  return deployedCapitalFromLegs(trade.quantity, trade.entryPrice) ?? trade.capital;
}

export function isPnlTradeOpen(trade: PnlEntry) {
  const legs =
    trade.quantity != null &&
    trade.quantity > 0 &&
    trade.entryPrice != null &&
    trade.entryPrice > 0;
  return legs && trade.exitPrice == null;
}

export function isPnlTradeClosed(trade: PnlEntry) {
  return !isPnlTradeOpen(trade);
}

export function tradingDaysOpenCount(
  entryDate: string,
  asOfDate: string,
  holidays: MarketHoliday[] = DEFAULT_MARKET_HOLIDAYS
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

export function pnlTradeHoldDays(trade: PnlEntry, holidays: MarketHoliday[] = DEFAULT_MARKET_HOLIDAYS) {
  if (isPnlTradeOpen(trade)) return null;
  const exit = trade.exitDate ?? trade.date;
  if (exit < trade.date) return null;
  return tradingDaysOpenCount(trade.date, exit, holidays);
}

export function openTradesAsOf(trades: PnlEntry[], asOfDate: string) {
  return trades.filter((trade) => isPnlTradeOpen(trade) && trade.date <= asOfDate);
}

export function closedTradesOn(trades: PnlEntry[], date: string) {
  return trades.filter((trade) => {
    if (!isPnlTradeClosed(trade)) return false;
    if (trade.exitDate) return trade.exitDate === date;
    return trade.date === date;
  });
}

export function dayViewTradeCount(trades: PnlEntry[], date: string) {
  return openTradesAsOf(trades, date).length + closedTradesOn(trades, date).length;
}

export function tradingDaysBetween(start: string, end: string, holidays: MarketHoliday[] = DEFAULT_MARKET_HOLIDAYS) {
  if (start > end) return [];
  const closed = new Set(holidays.map((holiday) => holiday.date));
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    const weekday = parseYmd(cursor).getDay();
    if (weekday !== 0 && weekday !== 6 && !closed.has(cursor)) days.push(cursor);
    if (cursor === end) break;
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function tradingDaysInMonth(year: number, month: number, holidays: MarketHoliday[] = DEFAULT_MARKET_HOLIDAYS) {
  const closed = new Set(holidays.map((holiday) => holiday.date));
  const days: string[] = [];
  for (let day = 1; day <= 31; day += 1) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (parseYmd(key).getMonth() + 1 !== month) break;
    const weekday = parseYmd(key).getDay();
    if (weekday === 0 || weekday === 6) continue;
    if (closed.has(key)) continue;
    days.push(key);
  }
  return days;
}

export function weekTradingDays(monday: string, holidays: MarketHoliday[] = DEFAULT_MARKET_HOLIDAYS) {
  const days: string[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const key = addDays(monday, offset);
    const weekday = parseYmd(key).getDay();
    if (weekday === 0 || weekday === 6) continue;
    if (holidays.some((holiday) => holiday.date === key)) continue;
    days.push(key);
  }
  return days;
}

export function closedInPeriod(trades: PnlEntry[], dates: Set<string>) {
  return trades.filter((trade) => {
    if (!isPnlTradeClosed(trade)) return false;
    const booked = trade.exitDate ?? trade.date;
    return dates.has(booked);
  });
}

export function sumPnlTrades(trades: PnlEntry[], category: "all" | "options" | "equity" = "all") {
  return trades
    .filter((trade) => category === "all" || trade.category === category)
    .reduce((total, trade) => total + trade.pnl, 0);
}

export function parseLegInput(raw: string, allowZero = false): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (Number.isNaN(value) || value < 0 || (!allowZero && value <= 0)) return null;
  return roundMoney(value);
}