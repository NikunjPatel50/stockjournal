import { AppState, type AppStateStatus } from "react-native";
import { apiFetch, loadSessionToken } from "./api-client";

export type MobileTrade = {
  id: string;
  ticker: string;
  assetClass: string;
  direction: string;
  status: string;
  outcome: string;
  entryDate: string;
  exitDate: string;
  pnl: number;
  notes: string;
};

export type PnlEntry = {
  id: string;
  date: string;
  category: "options" | "equity";
  instrument: string;
  pnl: number;
  note: string;
  capital: number | null;
  quantity: number | null;
  entryPrice: number | null;
  exitPrice: number | null;
  exitDate: string | null;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatInr(value: number) {
  return inr.format(value);
}

export function trackerYear(trades: PnlEntry[]) {
  const years = trades.map((trade) => Number(trade.date.slice(0, 4))).filter((value) => value > 2000);
  const current = new Date().getFullYear();
  if (years.includes(current)) return current;
  return [...years].sort((left, right) => right - left)[0] ?? current;
}

export function trackerTradesInYear(trades: PnlEntry[], year: number) {
  const prefix = `${year}-`;
  return trades.filter((trade) => trade.date.startsWith(prefix));
}

export function formatDay(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function asTrade(raw: unknown): MobileTrade | null {
  if (!raw || typeof raw !== "object") return null;
  const trade = raw as Record<string, unknown>;
  if (typeof trade.id !== "string" || typeof trade.ticker !== "string") return null;
  return {
    id: trade.id,
    ticker: trade.ticker,
    assetClass: typeof trade.assetClass === "string" ? trade.assetClass : "Equities",
    direction: typeof trade.direction === "string" ? trade.direction : "Long",
    status: typeof trade.status === "string" ? trade.status : "Closed",
    outcome: typeof trade.outcome === "string" ? trade.outcome : "",
    entryDate: typeof trade.entryDate === "string" ? trade.entryDate : "",
    exitDate: typeof trade.exitDate === "string" ? trade.exitDate : "",
    pnl: asNumber(trade.pnl) ?? 0,
    notes: typeof trade.notes === "string" ? trade.notes : "",
  };
}

function asNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function ymdPart(value: unknown) {
  if (typeof value !== "string") return "";
  return /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())?.[1] ?? "";
}

function asPnl(raw: unknown): PnlEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const trade = raw as Record<string, unknown>;
  if (typeof trade.id !== "string") return null;
  const date = ymdPart(trade.date);
  if (!date) return null;
  if (trade.category !== "options" && trade.category !== "equity") return null;
  const pnl = asNumber(trade.pnl);
  if (pnl == null) return null;
  const legQty =
    typeof trade.quantity === "number" && Number.isFinite(trade.quantity) && trade.quantity > 0
      ? Math.round(trade.quantity * 100) / 100
      : null;
  const entryPrice =
    typeof trade.entryPrice === "number" && Number.isFinite(trade.entryPrice) && trade.entryPrice > 0
      ? Math.round(trade.entryPrice * 100) / 100
      : null;
  const exitPrice =
    typeof trade.exitPrice === "number" && Number.isFinite(trade.exitPrice) && trade.exitPrice >= 0
      ? Math.round(trade.exitPrice * 100) / 100
      : null;
  const exitDate =
    typeof trade.exitDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(trade.exitDate) ? trade.exitDate : null;

  return {
    id: trade.id,
    date,
    category: trade.category,
    instrument: typeof trade.instrument === "string" ? trade.instrument : "–",
    pnl,
    note: typeof trade.note === "string" ? trade.note : "",
    capital:
      typeof trade.capital === "number" && Number.isFinite(trade.capital) && trade.capital > 0
        ? Math.round(trade.capital * 100) / 100
        : null,
    quantity: legQty,
    entryPrice,
    exitPrice,
    exitDate,
  };
}

type AccountSnapshot = { trades: MobileTrade[]; pnl: PnlEntry[] };

let accountSnapshot: AccountSnapshot | null = null;
let accountRequest: Promise<AccountSnapshot | { error: string }> | null = null;
const accountListeners = new Set<() => void>();
let liveUserId: string | null = null;
let livePoll: ReturnType<typeof setInterval> | null = null;
let liveAppState: { remove: () => void } | null = null;
let lastLiveStamp = "";
let writing = 0;

const LIVE_POLL_MS = 4000;

export function cachedAccountData() {
  return accountSnapshot;
}

export function subscribeAccountData(listener: () => void) {
  accountListeners.add(listener);
  return () => {
    accountListeners.delete(listener);
  };
}

function notifyAccountListeners() {
  for (const listener of accountListeners) listener();
}

function snapshotFromRow(row: { journal_trades?: unknown; display?: unknown; updated_at?: string | null; journal_trades_updated_at?: string | null } | null): AccountSnapshot {
  const trades = Array.isArray(row?.journal_trades)
    ? row.journal_trades.flatMap((item) => {
        const trade = asTrade(item);
        return trade ? [trade] : [];
      })
    : [];
  const display =
    row?.display && typeof row.display === "object" && !Array.isArray(row.display)
      ? (row.display as Record<string, unknown>)
      : {};
  const tracker =
    display.pnl_tracker && typeof display.pnl_tracker === "object"
      ? (display.pnl_tracker as Record<string, unknown>)
      : {};
  const pnl = Array.isArray(tracker.trades)
    ? tracker.trades.flatMap((item) => {
        const trade = asPnl(item);
        return trade ? [trade] : [];
      })
    : [];

  trades.sort((left, right) => right.entryDate.localeCompare(left.entryDate));
  pnl.sort((left, right) => right.date.localeCompare(left.date) || right.pnl - left.pnl);
  return { trades, pnl };
}

function applyAccountRow(
  row: { journal_trades?: unknown; display?: unknown; updated_at?: string | null; journal_trades_updated_at?: string | null } | null,
  force = false
) {
  if (!row) return;
  const stamp = `${row.updated_at ?? ""}|${row.journal_trades_updated_at ?? ""}`;
  if (!force && stamp && stamp === lastLiveStamp) return;
  lastLiveStamp = stamp;
  accountSnapshot = snapshotFromRow(row);
  notifyAccountListeners();
}

export async function loadAccountData(): Promise<AccountSnapshot | { error: string }> {
  if (!accountRequest) {
    accountRequest = fetchAccountData().finally(() => {
      accountRequest = null;
    });
  }
  return accountRequest;
}

async function signedInUserId() {
  const token = await loadSessionToken();
  if (!token) return null;
  const response = await apiFetch("/api/mobile/auth/session");
  if (!response.ok) return null;
  const body = (await response.json()) as { user?: { id?: string } };
  return body.user?.id ?? null;
}

async function fetchAccountRow() {
  const response = await apiFetch("/api/mobile/account");
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? "Could not load account data" } as const;
  }
  const row = (await response.json()) as {
    journal_trades?: unknown;
    journal_trades_updated_at?: string | null;
    display?: unknown;
    updated_at?: string | null;
  };
  return { row } as const;
}

async function fetchAccountData(): Promise<AccountSnapshot | { error: string }> {
  const userId = await signedInUserId();
  if (!userId) return { error: "Not signed in" };
  const result = await fetchAccountRow();
  if ("error" in result) return { error: result.error };
  applyAccountRow(result.row, true);
  return accountSnapshot ?? { trades: [], pnl: [] };
}

async function pullAccountLive(force = false) {
  if (writing > 0) return;
  const userId = await signedInUserId();
  if (!userId) return;
  const result = await fetchAccountRow();
  if ("error" in result) return;
  applyAccountRow(result.row, force);
}

export function startAccountLiveSync(userId: string) {
  if (liveUserId === userId && livePoll) return;
  stopAccountLiveSync();
  liveUserId = userId;
  void pullAccountLive(true);

  livePoll = setInterval(() => {
    if (AppState.currentState === "active") void pullAccountLive();
  }, LIVE_POLL_MS);

  liveAppState = AppState.addEventListener("change", (state: AppStateStatus) => {
    if (state === "active") void pullAccountLive();
  });
}

export function stopAccountLiveSync() {
  liveUserId = null;
  lastLiveStamp = "";
  if (livePoll) {
    clearInterval(livePoll);
    livePoll = null;
  }
  liveAppState?.remove();
  liveAppState = null;
}

function cleanPnl(entry: Omit<PnlEntry, "id"> & { id?: string }): PnlEntry {
  const quantity =
    entry.quantity != null && entry.quantity > 0 ? Math.round(entry.quantity * 100) / 100 : null;
  const entryPrice =
    entry.entryPrice != null && entry.entryPrice > 0 ? Math.round(entry.entryPrice * 100) / 100 : null;
  const exitPrice =
    entry.exitPrice != null && entry.exitPrice >= 0 ? Math.round(entry.exitPrice * 100) / 100 : null;
  const exitDate =
    entry.exitDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.exitDate) ? entry.exitDate : null;
  let capital = entry.capital != null && entry.capital > 0 ? Math.round(entry.capital * 100) / 100 : null;
  if (quantity != null && entryPrice != null) {
    capital = Math.round(quantity * entryPrice * 100) / 100;
  }
  return {
    id: entry.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    date: entry.date,
    category: entry.category,
    instrument: entry.instrument.trim() || "–",
    pnl: Math.round(entry.pnl * 100) / 100,
    note: entry.note.trim(),
    capital,
    quantity,
    entryPrice,
    exitPrice,
    exitDate,
  };
}

async function writePnlTrades(
  change: (trades: unknown[]) => unknown[] | { error: string }
): Promise<{ ok: true } | { error: string }> {
  writing += 1;
  try {
    const userId = await signedInUserId();
    if (!userId) return { error: "Not signed in" };
    const loaded = await fetchAccountRow();
    if ("error" in loaded) return { error: loaded.error };

    const display =
      loaded.row.display && typeof loaded.row.display === "object" && !Array.isArray(loaded.row.display)
        ? { ...(loaded.row.display as Record<string, unknown>) }
        : {};
    const tracker =
      display.pnl_tracker && typeof display.pnl_tracker === "object" && !Array.isArray(display.pnl_tracker)
        ? { ...(display.pnl_tracker as Record<string, unknown>) }
        : {};
    const existing = Array.isArray(tracker.trades) ? tracker.trades : [];
    const next = change(existing);
    if (!Array.isArray(next)) return next;

    const patchResponse = await apiFetch("/api/mobile/account", {
      method: "PATCH",
      body: JSON.stringify({
        display: {
          ...display,
          pnl_tracker: {
            ...tracker,
            trades: next,
          },
        },
      }),
    });
    if (!patchResponse.ok) {
      const body = (await patchResponse.json().catch(() => ({}))) as { error?: string };
      return { error: body.error ?? "Update failed" };
    }
    if (accountSnapshot) {
      const pnl = next.flatMap((item) => {
        const trade = asPnl(item);
        return trade ? [trade] : [];
      });
      pnl.sort((left, right) => right.date.localeCompare(left.date) || right.pnl - left.pnl);
      accountSnapshot = { ...accountSnapshot, pnl };
      notifyAccountListeners();
    }
    return { ok: true };
  } finally {
    writing = Math.max(0, writing - 1);
  }
}

export async function addPnlTrade(
  entry: Omit<PnlEntry, "id">
): Promise<{ ok: true } | { error: string }> {
  const trade = cleanPnl(entry);
  return writePnlTrades((existing) => [...existing, trade]);
}

export async function updatePnlTrade(entry: PnlEntry): Promise<{ ok: true } | { error: string }> {
  const trade = cleanPnl(entry);
  return writePnlTrades((existing) => {
    let found = false;
    const next = existing.map((item) => {
      if (!item || typeof item !== "object" || (item as { id?: string }).id !== trade.id) return item;
      found = true;
      return { ...item, ...trade };
    });
    return found ? next : { error: "Trade not found" };
  });
}

export async function patchPnlTrade(
  id: string,
  patch: Partial<Omit<PnlEntry, "id">>
): Promise<{ ok: true } | { error: string }> {
  return writePnlTrades((existing) => {
    let found = false;
    const next = existing.map((item) => {
      if (!item || typeof item !== "object" || (item as { id?: string }).id !== id) return item;
      found = true;
      const current = asPnl(item);
      if (!current) return item;
      return cleanPnl({ ...current, ...patch, id });
    });
    return found ? next : { error: "Trade not found" };
  });
}

export async function deletePnlTrade(id: string): Promise<{ ok: true } | { error: string }> {
  return writePnlTrades((existing) =>
    existing.filter((item) => !item || typeof item !== "object" || (item as { id?: string }).id !== id)
  );
}

export type JournalDraft = {
  ticker: string;
  assetClass: string;
  direction: string;
  status: string;
  entryDate: string;
  exitDate: string;
  pnl: number;
  notes: string;
};

function newTradeId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function outcomeFor(pnl: number) {
  if (pnl > 0) return "Win";
  if (pnl < 0) return "Loss";
  return "Breakeven";
}

function journalFields(draft: JournalDraft) {
  const pnl = Math.round(draft.pnl * 100) / 100;
  return {
    ticker: draft.ticker.trim().toUpperCase() || "–",
    assetClass: draft.assetClass === "Options" ? "Options" : "Equities",
    direction: draft.direction === "Short" ? "Short" : "Long",
    status: draft.status === "Active" ? "Active" : "Closed",
    entryDate: draft.entryDate.trim(),
    exitDate: draft.exitDate.trim(),
    pnl,
    notes: draft.notes.trim(),
    outcome: outcomeFor(pnl),
  };
}

async function writeJournalTrades(
  change: (trades: unknown[]) => unknown[] | { error: string }
): Promise<{ ok: true } | { error: string }> {
  writing += 1;
  try {
    const userId = await signedInUserId();
    if (!userId) return { error: "Not signed in" };
    const loaded = await fetchAccountRow();
    if ("error" in loaded) return { error: loaded.error };
    const existing = Array.isArray(loaded.row.journal_trades) ? loaded.row.journal_trades : [];
    const next = change(existing);
    if (!Array.isArray(next)) return next;
    const patchResponse = await apiFetch("/api/mobile/account", {
      method: "PATCH",
      body: JSON.stringify({ journal_trades: next }),
    });
    if (!patchResponse.ok) {
      const body = (await patchResponse.json().catch(() => ({}))) as { error?: string };
      return { error: body.error ?? "Update failed" };
    }
    if (accountSnapshot) {
      const trades = next.flatMap((item) => {
        const trade = asTrade(item);
        return trade ? [trade] : [];
      });
      trades.sort((left, right) => right.entryDate.localeCompare(left.entryDate));
      accountSnapshot = { ...accountSnapshot, trades };
      notifyAccountListeners();
    }
    return { ok: true };
  } finally {
    writing = Math.max(0, writing - 1);
  }
}

export async function addJournalTrade(draft: JournalDraft): Promise<{ ok: true } | { error: string }> {
  const fields = journalFields(draft);
  return writeJournalTrades((existing) => [
    ...existing,
    {
      id: newTradeId(),
      strategy: "",
      tags: [],
      entryPrice: 0,
      exitPrice: 0,
      quantity: 0,
      fees: 0,
      stopLoss: 0,
      profitTarget: 0,
      roi: 0,
      holdTimeHours: 0,
      riskReward: "",
      plannedRisk: 0,
      realizedRisk: 0,
      mindset: 0,
      psychology: [],
      executions: [],
      screenshots: [],
      ...fields,
    },
  ]);
}

export async function updateJournalTrade(id: string, draft: JournalDraft): Promise<{ ok: true } | { error: string }> {
  const fields = journalFields(draft);
  return writeJournalTrades((existing) => {
    let found = false;
    const next = existing.map((item) => {
      if (!item || typeof item !== "object" || (item as { id?: string }).id !== id) return item;
      found = true;
      return { ...item, ...fields };
    });
    return found ? next : { error: "Trade not found" };
  });
}

export async function duplicateJournalTrade(id: string): Promise<{ ok: true } | { error: string }> {
  return writeJournalTrades((existing) => {
    const source = existing.find((item) => item && typeof item === "object" && (item as { id?: string }).id === id);
    if (!source || typeof source !== "object") return { error: "Trade not found" };
    return [...existing, { ...source, id: newTradeId() }];
  });
}

export async function deleteJournalTrade(id: string): Promise<{ ok: true } | { error: string }> {
  return writeJournalTrades((existing) =>
    existing.filter((item) => !item || typeof item !== "object" || (item as { id?: string }).id !== id)
  );
}
