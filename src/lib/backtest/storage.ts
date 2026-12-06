import type {
  BacktestRun,
  BacktestStore,
  BacktestStrategyConfig,
  SavedStrategy,
} from "@/lib/backtest/types";
import { getActiveStorageUserId } from "@/lib/user-storage";

const GUEST_KEY = "swingtradinglog_backtests_guest_v1";

export function backtestsStorageKey(userId: string) {
  return `swingtradinglog_backtests_v1_${userId}`;
}

function storageKey() {
  const userId = getActiveStorageUserId();
  return userId ? backtestsStorageKey(userId) : GUEST_KEY;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const EMPTY_STORE: BacktestStore = { strategies: [], runs: [] };

function isSampleRecord(id: string) {
  return id.startsWith("seed-");
}

function withoutSampleData(store: BacktestStore): BacktestStore {
  return {
    strategies: store.strategies.filter((item) => !isSampleRecord(item.config.id)),
    runs: store.runs.filter(
      (run) => !isSampleRecord(run.id) && !isSampleRecord(run.strategyId)
    ),
  };
}

export function loadBacktestStore(): BacktestStore {
  if (typeof window === "undefined") return EMPTY_STORE;
  try {
    const raw = window.localStorage.getItem(storageKey());
    if (!raw) return EMPTY_STORE;
    const parsed = JSON.parse(raw) as BacktestStore;
    if (!Array.isArray(parsed.strategies) || !Array.isArray(parsed.runs)) {
      return EMPTY_STORE;
    }
    const cleaned = withoutSampleData(parsed);
    if (
      cleaned.strategies.length !== parsed.strategies.length ||
      cleaned.runs.length !== parsed.runs.length
    ) {
      window.localStorage.setItem(storageKey(), JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return EMPTY_STORE;
  }
}

export function saveBacktestStore(store: BacktestStore) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey(), JSON.stringify(store));
}

export function configsEqual(left: BacktestStrategyConfig, right: BacktestStrategyConfig) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function saveStrategy(store: BacktestStore, config: BacktestStrategyConfig): BacktestStore {
  const now = new Date().toISOString();
  const existing = store.strategies.find((item) => item.config.id === config.id);
  if (!existing) {
    const created: SavedStrategy = {
      config: clone(config),
      version: 1,
      versions: [{ version: 1, savedAt: now, config: clone(config) }],
      createdAt: now,
      updatedAt: now,
      lastRunAt: null,
      lastNetPnl: null,
    };
    return { ...store, strategies: [created, ...store.strategies] };
  }
  if (configsEqual(existing.config, config)) {
    return store;
  }
  const version = existing.version + 1;
  const next: SavedStrategy = {
    ...existing,
    config: clone(config),
    version,
    versions: [
      ...existing.versions,
      { version, savedAt: now, config: clone(config) },
    ],
    updatedAt: now,
  };
  return {
    ...store,
    strategies: store.strategies.map((item) => (item.config.id === config.id ? next : item)),
  };
}

export function recordRun(store: BacktestStore, run: BacktestRun): BacktestStore {
  const withRun = { ...store, runs: [run, ...store.runs] };
  return {
    ...withRun,
    strategies: withRun.strategies.map((item) =>
      item.config.id === run.strategyId
        ? {
            ...item,
            lastRunAt: run.finishedAt,
            lastNetPnl: run.result.summary.netPnl,
          }
        : item
    ),
  };
}
