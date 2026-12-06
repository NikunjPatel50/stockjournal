"use client";

export type UserSettingsLiveRow = {
  journal_trades?: unknown;
  journal_trades_updated_at?: string | null;
  display?: unknown;
  updated_at?: string | null;
};

const PNL_TRACKER_KEY = "pnl_tracker";

export function pnlTrackerFromDisplay(display: unknown): {
  holidays: unknown;
  trades: unknown;
} {
  if (!display || typeof display !== "object" || Array.isArray(display)) {
    return { holidays: [], trades: [] };
  }
  const tracker = (display as Record<string, unknown>)[PNL_TRACKER_KEY];
  if (!tracker || typeof tracker !== "object" || Array.isArray(tracker)) {
    return { holidays: [], trades: [] };
  }
  const record = tracker as Record<string, unknown>;
  return {
    holidays: record.holidays ?? [],
    trades: record.trades ?? [],
  };
}

type Listener = (row: UserSettingsLiveRow) => void;

const POLL_MS = 4000;

type LiveHandle = {
  listeners: Set<Listener>;
  stop: () => void;
};

const lives = new Map<string, LiveHandle>();

function startLive(userId: string): LiveHandle {
  const listeners = new Set<Listener>();
  let cancelled = false;
  let lastStamp = "";
  let pollTimer: number | null = null;

  function emit(row: UserSettingsLiveRow) {
    for (const listener of listeners) listener(row);
  }

  async function pull(force = false) {
    if (cancelled) return;
    try {
      const response = await fetch("/api/user-settings/live", {
        credentials: "include",
      });
      if (cancelled || !response.ok) return;
      const data = (await response.json()) as UserSettingsLiveRow;
      if (!data) return;
      const stamp = `${data.updated_at ?? ""}|${data.journal_trades_updated_at ?? ""}`;
      if (!force && stamp && stamp === lastStamp) return;
      lastStamp = stamp;
      emit(data);
    } catch {
      // ignore transient network errors
    }
  }

  function startPoll() {
    if (pollTimer != null || cancelled) return;
    pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, POLL_MS);
  }

  function stopPoll() {
    if (pollTimer == null) return;
    window.clearInterval(pollTimer);
    pollTimer = null;
  }

  void pull(true);
  startPoll();

  function onVisibility() {
    if (document.visibilityState === "visible") void pull();
  }

  window.addEventListener("focus", onVisibility);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    listeners,
    stop() {
      cancelled = true;
      stopPoll();
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/**
 * Keep the open browser in sync when journal or P/L trades change on another
 * device. Polls the app's Postgres-backed API (replaces Supabase Realtime).
 */
export function subscribeUserSettingsLive(userId: string, onChange: Listener): () => void {
  let live = lives.get(userId);
  if (!live) {
    live = startLive(userId);
    lives.set(userId, live);
  }

  live.listeners.add(onChange);

  return () => {
    live!.listeners.delete(onChange);
    if (live!.listeners.size === 0) {
      live!.stop();
      lives.delete(userId);
    }
  };
}