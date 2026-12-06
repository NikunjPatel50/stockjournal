import {
  UNDERLYING_SPECS,
  type BacktestUnderlying,
  type ExpiryCycle,
  type ExpirySlot,
} from "@/lib/backtest/types";

export function parseYmd(ymd: string) {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatYmd(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(ymd: string, days: number) {
  const date = parseYmd(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return formatYmd(date);
}

export function weekday(ymd: string) {
  return parseYmd(ymd).getUTCDay();
}

export function listBusinessDays(from: string, to: string) {
  const days: string[] = [];
  if (from > to) return days;
  let cursor = from;
  while (cursor <= to) {
    const day = weekday(cursor);
    if (day !== 0 && day !== 6) days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

function lastWeekdayOfMonth(year: number, monthIndex: number, expiryWeekday: number) {
  const date = new Date(Date.UTC(year, monthIndex + 1, 0));
  while (date.getUTCDay() !== expiryWeekday) {
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return formatYmd(date);
}

function weeklyCandidates(from: string, expiryWeekday: number) {
  const dates: string[] = [];
  let cursor = from;
  const end = addDays(from, 140);
  while (cursor <= end) {
    if (weekday(cursor) === expiryWeekday) dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function monthlyCandidates(from: string, expiryWeekday: number) {
  const start = parseYmd(from);
  const dates: string[] = [];
  for (let offset = 0; offset < 8; offset += 1) {
    const month = start.getUTCMonth() + offset;
    const year = start.getUTCFullYear() + Math.floor(month / 12);
    const monthIndex = ((month % 12) + 12) % 12;
    const expiry = lastWeekdayOfMonth(year, monthIndex, expiryWeekday);
    if (expiry >= from) dates.push(expiry);
  }
  return dates;
}

export function resolveExpiry(input: {
  session: string;
  underlying: BacktestUnderlying;
  cycle: ExpiryCycle;
  slot: ExpirySlot;
}) {
  const spec = UNDERLYING_SPECS[input.underlying];
  const candidates =
    input.cycle === "weekly"
      ? weeklyCandidates(input.session, spec.expiryWeekday)
      : monthlyCandidates(input.session, spec.expiryWeekday);
  const index = input.slot === "current" ? 0 : input.slot === "next" ? 1 : 2;
  return candidates[index] ?? candidates[candidates.length - 1] ?? input.session;
}

export function isExpirySession(
  session: string,
  underlying: BacktestUnderlying,
  cycle: ExpiryCycle
) {
  return resolveExpiry({ session, underlying, cycle, slot: "current" }) === session;
}

export function dteDays(session: string, expiry: string) {
  const ms = parseYmd(expiry).getTime() - parseYmd(session).getTime();
  return Math.round(ms / 86_400_000);
}
