"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import type { JournalTrade } from "@/lib/journal-types";
import { PRACTICE_OPTIONS_TRADE_IDS } from "@/lib/practice-options-trades";
import { normalizeJournalTrade } from "@/lib/journal-types";
import {
  getActiveStorageUserId,
  LEGACY_TRADES_BACKUP_KEY,
  tradesStorageKey,
} from "@/lib/user-storage";
import {
  currentJournalEditVersion,
  getLocalTradesSyncTime,
  noteJournalEdit,
  mergeTradesByRecency,
  pushTradesToCloud,
  setLocalTradesSyncTime,
  syncJournalTradesWithCloud,
} from "@/lib/trades-cloud-sync";
import { subscribeUserSettingsLive } from "@/lib/user-settings-live";

export const TRADES_UPDATED_EVENT = "tradetracker-trades-updated";
export const USER_STORAGE_BOUND_EVENT = "tradetracker-user-storage-bound";

const CLOUD_PUSH_DEBOUNCE_MS = 1500;

const LEGACY_DEMO_SEED_KEY = "tradetracker_journal_demo_seeded_v1";

const cloudPushTimers = new Map<string, number>();
const cloudPushPending = new Map<string, JournalTrade[]>();

function scheduleCloudPush(userId: string, trades: JournalTrade[]) {
  cloudPushPending.set(userId, trades);
  const existing = cloudPushTimers.get(userId);
  if (existing != null) {
    window.clearTimeout(existing);
  }

  const timer = window.setTimeout(() => {
    cloudPushTimers.delete(userId);
    const pending = cloudPushPending.get(userId);
    cloudPushPending.delete(userId);
    if (pending) {
      void pushTradesToCloud(userId, pending);
    }
  }, CLOUD_PUSH_DEBOUNCE_MS);

  cloudPushTimers.set(userId, timer);
}

export function hasPendingJournalCloudPush(userId: string) {
  return cloudPushPending.has(userId) || cloudPushTimers.has(userId);
}

function tradesFingerprint(trades: JournalTrade[]) {
  return trades
    .map((trade) => `${trade.id}:${trade.status}:${trade.pnl}:${trade.exitDate}:${trade.entryDate}:${trade.ticker}`)
    .sort()
    .join("|");
}

function isLegacyDemoTrade(trade: JournalTrade): boolean {
  if (trade.id.startsWith("mock-journal-")) return true;
  if (PRACTICE_OPTIONS_TRADE_IDS.has(trade.id)) return true;
  return (
    trade.notes?.includes("Demo trade") === true &&
    trade.notes.includes("pagination")
  );
}

function stripLegacyDemoTrades(trades: JournalTrade[]): JournalTrade[] {
  return trades.filter((t) => !isLegacyDemoTrade(t));
}

/** Keep every lot; only assign a new id when two trades share the same id. */
function ensureUniqueTradeIds(trades: JournalTrade[]): JournalTrade[] {
  const seen = new Set<string>();
  let changed = false;
  const next = trades.map((trade) => {
    const id = trade.id?.trim() ?? "";
    if (id && !seen.has(id)) {
      seen.add(id);
      return trade;
    }
    changed = true;
    let unique = crypto.randomUUID();
    while (seen.has(unique)) unique = crypto.randomUUID();
    seen.add(unique);
    return { ...trade, id: unique };
  });
  return changed ? next : trades;
}

function resolveTradesKey(): string | null {
  const userId = getActiveStorageUserId();
  return userId ? tradesStorageKey(userId) : null;
}

export function loadJournalTrades(userId?: string | null): JournalTrade[] {
  if (typeof window === "undefined") return [];

  localStorage.removeItem(LEGACY_DEMO_SEED_KEY);

  const id = userId ?? getActiveStorageUserId();
  if (!id) return [];

  const key = tradesStorageKey(id);
  let raw = localStorage.getItem(key);

  if (!raw) {
    const legacy = localStorage.getItem(LEGACY_TRADES_BACKUP_KEY);
    if (legacy) {
      raw = legacy;
      localStorage.setItem(key, legacy);
      localStorage.removeItem(LEGACY_TRADES_BACKUP_KEY);
    }
  }

  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as JournalTrade[];
    const normalized = Array.isArray(parsed)
      ? parsed.map((t) => normalizeJournalTrade(t))
      : [];
    const stripped = stripLegacyDemoTrades(normalized);
    const cleaned = ensureUniqueTradeIds(stripped);
    if (cleaned !== stripped || stripped.length !== normalized.length) {
      localStorage.setItem(key, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveJournalTrades(
  trades: JournalTrade[],
  options?: { fromSync?: boolean }
) {
  if (typeof window === "undefined") return;
  const key = resolveTradesKey();
  const userId = getActiveStorageUserId();
  if (!key || !userId) return;
  const unique = ensureUniqueTradeIds(trades);
  if (!options?.fromSync) noteJournalEdit();
  localStorage.setItem(key, JSON.stringify(unique));
  setLocalTradesSyncTime(userId, Date.now());
  if (!options?.fromSync) scheduleCloudPush(userId, unique);
  queueMicrotask(() => {
    window.dispatchEvent(new Event(TRADES_UPDATED_EVENT));
  });
}

export function useJournalTradesState() {
  const [userId, setUserId] = useState<string | null>(null);
  const [trades, setTradesState] = useState<JournalTrade[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useLayoutEffect(() => {
    setUserId(getActiveStorageUserId());
  }, []);

  useEffect(() => {
    function syncUser() {
      setUserId(getActiveStorageUserId());
    }
    window.addEventListener(USER_STORAGE_BOUND_EVENT, syncUser);
    return () => window.removeEventListener(USER_STORAGE_BOUND_EVENT, syncUser);
  }, []);

  // Layout effect so the stored trades are on screen in the first painted
  // frame rather than after a placeholder flash.
  useLayoutEffect(() => {
    if (!userId) {
      setTradesState([]);
      setHydrated(true);
      return;
    }

    const local = loadJournalTrades(userId);
    setTradesState(local);
    setHydrated(true);

    let cancelled = false;

    const applyCloud = (snapshot: JournalTrade[]) => {
      const version = currentJournalEditVersion();
      return syncJournalTradesWithCloud(userId, snapshot).then((merged) => {
        if (cancelled || currentJournalEditVersion() !== version) return;
        const unique = ensureUniqueTradeIds(merged);
        if (JSON.stringify(unique) === JSON.stringify(snapshot)) return;
        saveJournalTrades(unique, { fromSync: true });
        setTradesState(unique);
      });
    };

    void applyCloud(local);

    const retryTimer = window.setTimeout(() => {
      if (cancelled) return;
      const again = loadJournalTrades(userId);
      void applyCloud(again);
    }, 2500);

    function refresh() {
      setTradesState(loadJournalTrades(userId));
    }

    function pullWhenVisible() {
      if (document.visibilityState !== "visible") return;
      void applyCloud(loadJournalTrades(userId));
    }

    window.addEventListener(TRADES_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", pullWhenVisible);
    document.addEventListener("visibilitychange", pullWhenVisible);

    const stopLive = subscribeUserSettingsLive(userId, (row) => {
      if (cancelled || hasPendingJournalCloudPush(userId)) return;
      const remote = Array.isArray(row.journal_trades)
        ? row.journal_trades.map((item) => normalizeJournalTrade(item as JournalTrade))
        : [];
      const uniqueRemote = ensureUniqueTradeIds(stripLegacyDemoTrades(remote));
      const local = loadJournalTrades(userId);
      if (tradesFingerprint(uniqueRemote) === tradesFingerprint(local)) return;

      const remoteTime = row.journal_trades_updated_at
        ? Date.parse(row.journal_trades_updated_at)
        : Date.now();
      const localTime = getLocalTradesSyncTime(userId);
      const merged = ensureUniqueTradeIds(
        mergeTradesByRecency(local, localTime, uniqueRemote, Number.isFinite(remoteTime) ? remoteTime : Date.now())
      );
      if (tradesFingerprint(merged) === tradesFingerprint(local)) return;
      saveJournalTrades(merged, { fromSync: true });
      setTradesState(merged);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      stopLive();
      window.removeEventListener(TRADES_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", pullWhenVisible);
      document.removeEventListener("visibilitychange", pullWhenVisible);
    };
  }, [userId]);

  const setTrades = useCallback(
    (updater: JournalTrade[] | ((prev: JournalTrade[]) => JournalTrade[])) => {
      setTradesState((prev) => {
        const next = ensureUniqueTradeIds(
          typeof updater === "function" ? updater(prev) : updater
        );
        queueMicrotask(() => saveJournalTrades(next));
        return next;
      });
    },
    []
  );

  return { trades, setTrades, hydrated };
}
