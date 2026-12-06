import type { SupertrendBar } from "@/lib/screener/supertrend";

const IST = "Asia/Kolkata";
const SESSION_OPEN_MIN = 9 * 60 + 15;
const SESSION_CLOSE_MIN = 15 * 60 + 30;
const HOUR_SLOTS = 7;

function istClock(ts: number): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    minutes: Number(value("hour")) * 60 + Number(value("minute")),
  };
}

function istToUtcMs(date: string, minutes: number): number {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return Date.parse(`${date}T${hours}:${mins}:00+05:30`);
}

/** NSE 1H session bucket start (9:15, 10:15, … 15:15 IST), or null if outside hours. */
export function nseHourBucketStartMs(ts: number): number | null {
  const { date, minutes } = istClock(ts);
  if (minutes < SESSION_OPEN_MIN || minutes >= SESSION_CLOSE_MIN) return null;
  const slot = Math.min(
    Math.floor((minutes - SESSION_OPEN_MIN) / 60),
    HOUR_SLOTS - 1
  );
  return istToUtcMs(date, SESSION_OPEN_MIN + slot * 60);
}

function slotClosesAt(bucketStart: number): number {
  const { date, minutes } = istClock(bucketStart);
  if (minutes >= 15 * 60 + 15) return istToUtcMs(date, SESSION_CLOSE_MIN);
  return bucketStart + 60 * 60 * 1000;
}

export type MinuteBar = {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

/** Build TradingView-style NSE 1H candles and drop the still-open hour. */
export function closedNseHourBars(
  bars: MinuteBar[],
  now = Date.now()
): SupertrendBar[] {
  const buckets = new Map<number, SupertrendBar>();
  for (const bar of bars) {
    const start = nseHourBucketStartMs(bar.ts);
    if (start == null) continue;
    const existing = buckets.get(start);
    if (!existing) {
      buckets.set(start, {
        ts: start,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      });
      continue;
    }
    existing.high = Math.max(existing.high, bar.high);
    existing.low = Math.min(existing.low, bar.low);
    existing.close = bar.close;
  }

  return [...buckets.values()]
    .sort((left, right) => left.ts - right.ts)
    .filter((bar) => slotClosesAt(bar.ts) <= now);
}
