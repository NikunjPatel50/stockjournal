import { listBusinessDays, weekday } from "@/lib/backtest/calendar";
import {
  UNDERLYING_SPECS,
  type BacktestUnderlying,
} from "@/lib/backtest/types";

export type SessionBar = { minute: number; spot: number };

export type TradingSession = {
  date: string;
  weekday: number;
  open: number;
  close: number;
  bars: SessionBar[];
};

export type HistoryQuery = {
  underlying: BacktestUnderlying;
  from: string;
  to: string;
};

export interface OptionsHistoryAdapter {
  sessions(query: HistoryQuery): TradingSession[];
}

const SESSION_OPEN = 9 * 60 + 15;
const SESSION_CLOSE = 15 * 60 + 30;
const STEP = 5;

function hashString(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function unit(seed: number) {
  let state = seed || 1;
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}

/** Deterministic index path. Swap this adapter for a vendor feed later. */
export function buildMockSessions(query: HistoryQuery): TradingSession[] {
  const spec = UNDERLYING_SPECS[query.underlying];
  const days = listBusinessDays(query.from, query.to);
  let previous = spec.spot;
  return days.map((date, index) => {
    const shock = (unit(hashString(`${query.underlying}:${date}`)) - 0.48) * 0.018;
    const drift = Math.sin(index / 9) * 0.004;
    const open = Math.max(1, previous * (1 + drift));
    const close = Math.max(1, open * (1 + shock));
    const bars: SessionBar[] = [];
    const steps = Math.round((SESSION_CLOSE - SESSION_OPEN) / STEP);
    for (let step = 0; step <= steps; step += 1) {
      const progress = step / steps;
      const wave = Math.sin(progress * Math.PI) * open * 0.0025;
      const spot = open + (close - open) * progress + wave;
      bars.push({
        minute: SESSION_OPEN + step * STEP,
        spot: Math.round(spot * 100) / 100,
      });
    }
    previous = close;
    return { date, weekday: weekday(date), open, close, bars };
  });
}

export const mockHistoryAdapter: OptionsHistoryAdapter = {
  sessions: buildMockSessions,
};

let activeAdapter: OptionsHistoryAdapter = mockHistoryAdapter;

export function getHistoryAdapter() {
  return activeAdapter;
}

export function setHistoryAdapter(adapter: OptionsHistoryAdapter) {
  activeAdapter = adapter;
}
