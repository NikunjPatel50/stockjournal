import type { FeedbackCategory } from "@/lib/feedback";
import { normalizeJournalTrade } from "@/lib/journal-types";
import type { CurrencyCode } from "@/lib/settings";
import { DEFAULT_CURRENCY } from "@/lib/settings";
import { getAuthUserLastSignIn, listAuthUsers } from "@/lib/db/auth-users";
import {
  listFeedback,
  listFeedbackEmailsByUser,
  listFeedbackSummary,
} from "@/lib/db/feedback";
import { query } from "@/lib/db/pool";

export type AdminFeedbackRow = {
  id: string;
  userId: string;
  email: string;
  name: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
};

export type AdminUserRow = {
  userId: string;
  fullName: string;
  email: string | null;
  currency: string;
  tradeCount: number;
  goalCount: number;
  createdAt: string;
  lastTradeSync: string | null;
  lastSeen: string | null;
};

type AuthUserMeta = {
  email: string | null;
  lastSignInAt: string | null;
};

function laterIso(left: string | null | undefined, right: string | null | undefined) {
  const a = left && Date.parse(left);
  const b = right && Date.parse(right);
  const aOk = typeof a === "number" && Number.isFinite(a);
  const bOk = typeof b === "number" && Number.isFinite(b);
  if (aOk && bOk) return a >= b ? left! : right!;
  if (aOk) return left!;
  if (bOk) return right!;
  return null;
}

export type AdminTradeRow = {
  key: string;
  userId: string;
  userName: string;
  email: string | null;
  currency: CurrencyCode;
  ticker: string;
  assetClass: string;
  direction: string;
  status: "Active" | "Closed";
  outcome: string;
  strategy: string;
  entryDate: string;
  exitDate: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
};

export type AdminDashboardStats = {
  feedbackTotal: number;
  feedbackThisWeek: number;
  usersWithSettings: number;
  totalTradesSynced: number;
  totalGoals: number;
  activeSyncUsers7d: number;
  categoryCounts: Record<string, number>;
};

type UserSettingsRow = {
  user_id: string;
  full_name: string;
  currency: string;
  created_at: string;
  journal_trades: unknown;
  journal_trades_updated_at: string | null;
  last_seen_at?: string | null;
  display?: unknown;
};

function lastSeenFromDisplay(display: unknown): string | null {
  if (!display || typeof display !== "object" || Array.isArray(display)) {
    return null;
  }
  const value = (display as { last_seen_at?: unknown }).last_seen_at;
  return typeof value === "string" && value.trim() ? value : null;
}

type GoalRow = {
  user_id: string;
};

function tradeCountFromJournal(trades: unknown): number {
  return Array.isArray(trades) ? trades.length : 0;
}

/** Postgres may return timestamptz as Date objects — normalize for sorting and display. */
function asIsoString(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function asCurrency(value: string): CurrencyCode {
  if (
    value === "USD" ||
    value === "EUR" ||
    value === "GBP" ||
    value === "INR" ||
    value === "CAD"
  ) {
    return value;
  }
  return DEFAULT_CURRENCY;
}

async function loadAuthByUserId(): Promise<Map<string, AuthUserMeta>> {
  const auth = new Map<string, AuthUserMeta>();

  try {
    const users = await listAuthUsers();
    for (const user of users) {
      const lastSignInAt = (await getAuthUserLastSignIn(user.id)) ?? user.updatedAt;
      auth.set(user.id, {
        email: user.email,
        lastSignInAt,
      });
    }
  } catch {
    // Fall through to feedback emails below.
  }

  const feedbackRows = await listFeedbackEmailsByUser();
  for (const row of feedbackRows) {
    if (!row.email) continue;
    const current = auth.get(row.user_id);
    if (!current) {
      auth.set(row.user_id, { email: row.email, lastSignInAt: null });
    } else if (!current.email) {
      auth.set(row.user_id, { ...current, email: row.email });
    }
  }

  return auth;
}

function startOfWeekIso(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setDate(now.getDate() - diff);
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString();
}

function sevenDaysAgoIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}

export async function fetchAdminDashboardStats(): Promise<AdminDashboardStats> {
  const [feedback, settingsRes, goalsRes] = await Promise.all([
    listFeedbackSummary(),
    query<Pick<UserSettingsRow, "user_id" | "journal_trades" | "journal_trades_updated_at">>(
      `SELECT user_id, journal_trades, journal_trades_updated_at FROM public.user_settings`
    ),
    query<GoalRow>(`SELECT user_id FROM public.goals`),
  ]);

  const settings = settingsRes.rows;
  const goals = goalsRes.rows;

  const weekStart = startOfWeekIso();
  const weekAgo = sevenDaysAgoIso();

  const categoryCounts: Record<string, number> = {};
  let feedbackThisWeek = 0;

  for (const row of feedback) {
    categoryCounts[row.category] = (categoryCounts[row.category] ?? 0) + 1;
    const createdAt = asIsoString(row.created_at);
    if (createdAt && createdAt >= weekStart) feedbackThisWeek += 1;
  }

  let totalTradesSynced = 0;
  let activeSyncUsers7d = 0;
  for (const row of settings) {
    totalTradesSynced += tradeCountFromJournal(row.journal_trades);
    const lastSync = asIsoString(row.journal_trades_updated_at);
    if (lastSync && lastSync >= weekAgo) {
      activeSyncUsers7d += 1;
    }
  }

  return {
    feedbackTotal: feedback.length,
    feedbackThisWeek,
    usersWithSettings: settings.length,
    totalTradesSynced,
    totalGoals: goals.length,
    activeSyncUsers7d,
    categoryCounts,
  };
}

export async function fetchAdminFeedback(
  limit = 100
): Promise<AdminFeedbackRow[]> {
  const rows = await listFeedback(limit);

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    email: row.email,
    name: row.name,
    category: row.category as FeedbackCategory,
    message: row.message,
    createdAt: asIsoString(row.created_at) ?? "",
  }));
}

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  const [settingsRes, goalsRes, authByUser] = await Promise.all([
    query<UserSettingsRow>(
      `SELECT user_id, full_name, currency, created_at, journal_trades, journal_trades_updated_at, display
       FROM public.user_settings ORDER BY created_at DESC`
    ),
    query<GoalRow>(`SELECT user_id FROM public.goals`),
    loadAuthByUserId(),
  ]);

  const settings = settingsRes.rows;
  const goals = goalsRes.rows;

  const goalCountByUser = new Map<string, number>();
  for (const goal of goals) {
    goalCountByUser.set(
      goal.user_id,
      (goalCountByUser.get(goal.user_id) ?? 0) + 1
    );
  }

  return settings.map((row) => {
    const auth = authByUser.get(row.user_id);
    return {
      userId: row.user_id,
      fullName: row.full_name || "—",
      email: auth?.email ?? null,
      currency: row.currency,
      tradeCount: tradeCountFromJournal(row.journal_trades),
      goalCount: goalCountByUser.get(row.user_id) ?? 0,
      createdAt: asIsoString(row.created_at) ?? "",
      lastTradeSync: asIsoString(row.journal_trades_updated_at),
      lastSeen: laterIso(
        laterIso(asIsoString(row.last_seen_at), lastSeenFromDisplay(row.display)),
        auth?.lastSignInAt
      ),
    };
  });
}

export async function fetchAdminTrades(): Promise<AdminTradeRow[]> {
  const [settingsRes, emailByUser] = await Promise.all([
    query<Pick<UserSettingsRow, "user_id" | "full_name" | "currency" | "journal_trades">>(
      `SELECT user_id, full_name, currency, journal_trades FROM public.user_settings`
    ),
    loadAuthByUserId(),
  ]);

  const settings = settingsRes.rows;
  const rows: AdminTradeRow[] = [];

  for (const account of settings) {
    if (!Array.isArray(account.journal_trades)) continue;
    const currency = asCurrency(account.currency);
    const userName = account.full_name?.trim() || "—";
    const email = emailByUser.get(account.user_id)?.email ?? null;

    for (const raw of account.journal_trades) {
      if (raw == null || typeof raw !== "object") continue;
      const trade = normalizeJournalTrade(raw);
      rows.push({
        key: `${account.user_id}:${trade.id}`,
        userId: account.user_id,
        userName,
        email,
        currency,
        ticker: trade.ticker,
        assetClass: trade.assetClass,
        direction: trade.direction,
        status: trade.status === "Active" ? "Active" : "Closed",
        outcome: trade.outcome,
        strategy: trade.strategy,
        entryDate: trade.entryDate,
        exitDate: trade.exitDate,
        quantity: trade.quantity,
        entryPrice: trade.entryPrice,
        exitPrice: trade.exitPrice,
        pnl: trade.pnl,
      });
    }
  }

  rows.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  return rows;
}