"use client";

import {
  fetchCloudJournalTrades,
  saveCloudJournalTrades,
} from "@/app/actions/journal-trades-sync";
import type { JournalTrade } from "@/lib/journal-types";

const LOCAL_SYNC_META_PREFIX = "swingtradinglog_trades_sync_v1_";

/** Bumped on every local create, edit, or delete. In-flight syncs must not write over a newer one. */
let journalEditVersion = 0;

export function noteJournalEdit() {
  journalEditVersion += 1;
}

export function currentJournalEditVersion() {
  return journalEditVersion;
}

export function getLocalTradesSyncTime(userId: string): number {
  if (typeof window === "undefined") return 0;
  const raw = localStorage.getItem(`${LOCAL_SYNC_META_PREFIX}${userId}`);
  if (!raw) return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

export function setLocalTradesSyncTime(userId: string, ms: number) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${LOCAL_SYNC_META_PREFIX}${userId}`, String(ms));
}

function effectiveLocalSyncTime(localTime: number): number {
  return localTime;
}

function isActiveTrade(trade: JournalTrade): boolean {
  return (trade.status ?? "Closed") === "Active";
}

function isClosedTrade(trade: JournalTrade): boolean {
  return (trade.status ?? "Closed") === "Closed";
}

/** Prefer a closed copy over a stale open one when snapshots disagree. */
export function mergeJournalTradePair(
  local: JournalTrade,
  remote: JournalTrade,
  localTime: number,
  remoteTime: number
): JournalTrade {
  const localClosed = isClosedTrade(local);
  const remoteClosed = isClosedTrade(remote);
  const localActive = isActiveTrade(local);
  const remoteActive = isActiveTrade(remote);

  if (remoteClosed && localActive) return remote;
  if (localClosed && remoteActive) return local;

  if (localClosed && remoteClosed) {
    const localExitMs = Date.parse(local.exitDate);
    const remoteExitMs = Date.parse(remote.exitDate);
    if (
      Number.isFinite(localExitMs) &&
      Number.isFinite(remoteExitMs) &&
      localExitMs !== remoteExitMs
    ) {
      return localExitMs >= remoteExitMs ? local : remote;
    }
  }

  return localTime >= remoteTime ? local : remote;
}

/**
 * The newer snapshot owns the set of ids. A create stays, and a delete stays.
 * An unsynced browser (local time 0) still unions, so a first sign-in cannot
 * drop trades that have never been pushed.
 */
export function mergeTradesByRecency(
  local: JournalTrade[],
  localTime: number,
  remote: JournalTrade[],
  remoteTime: number
): JournalTrade[] {
  const localSynced = localTime > 0;
  const localOwnsSet = localSynced && localTime >= remoteTime;
  const remoteOwnsSet = localSynced && remoteTime > localTime;

  if (local.length === 0 && remote.length > 0) {
    return localOwnsSet ? local : remote;
  }
  if (remote.length === 0 && local.length > 0) {
    return remoteOwnsSet ? remote : local;
  }

  const localById = new Map(local.map((trade) => [trade.id, trade]));
  const remoteById = new Map(remote.map((trade) => [trade.id, trade]));
  const merged: JournalTrade[] = [];

  for (const id of new Set([...localById.keys(), ...remoteById.keys()])) {
    const localTrade = localById.get(id);
    const remoteTrade = remoteById.get(id);

    if (localTrade && remoteTrade) {
      merged.push(
        mergeJournalTradePair(localTrade, remoteTrade, localTime, remoteTime)
      );
      continue;
    }

    if (localTrade && remoteOwnsSet) continue;
    if (remoteTrade && localOwnsSet) continue;

    const side = localTrade ?? remoteTrade;
    if (side) merged.push(side);
  }

  return merged;
}

export async function pullTradesFromCloud(): Promise<{
  trades: JournalTrade[];
  updatedAtMs: number;
} | null> {
  const result = await fetchCloudJournalTrades();
  if (!result.ok) {
    console.warn("[trades-cloud-sync] pull failed", result.error);
    return null;
  }
  return { trades: result.trades, updatedAtMs: result.updatedAtMs };
}

export async function pushTradesToCloud(
  userId: string,
  trades: JournalTrade[]
): Promise<boolean> {
  const version = journalEditVersion;
  const cloud = await pullTradesFromCloud();
  if (journalEditVersion !== version) return false;

  const payload =
    cloud && cloud.trades.length > 0
      ? mergeTradesByRecency(
          trades,
          getLocalTradesSyncTime(userId),
          cloud.trades,
          cloud.updatedAtMs || 0
        )
      : trades;
  if (journalEditVersion !== version) return false;

  const result = await saveCloudJournalTrades(payload);
  if (!result.ok) {
    console.warn("[trades-cloud-sync] push failed", result.error);
    return false;
  }
  if (journalEditVersion !== version) return true;
  setLocalTradesSyncTime(userId, Date.now());
  return true;
}

export async function syncJournalTradesWithCloud(
  userId: string,
  localTrades: JournalTrade[]
): Promise<JournalTrade[]> {
  const localTime = getLocalTradesSyncTime(userId);
  const localEffective = effectiveLocalSyncTime(localTime);
  const cloud = await pullTradesFromCloud();

  if (!cloud) return localTrades;

  const merged = mergeTradesByRecency(
    localTrades,
    localEffective,
    cloud.trades,
    cloud.updatedAtMs || 0
  );

  const mergedJson = JSON.stringify(merged);
  const localJson = JSON.stringify(localTrades);

  if (mergedJson !== localJson) {
    setLocalTradesSyncTime(
      userId,
      Math.max(localEffective, cloud.updatedAtMs, Date.now())
    );
  }

  const shouldPush =
    merged.length > 0 &&
    (mergedJson !== localJson ||
      cloud.trades.length === 0 ||
      cloud.updatedAtMs === 0);

  if (shouldPush) {
    await pushTradesToCloud(userId, merged);
  }

  return merged;
}
