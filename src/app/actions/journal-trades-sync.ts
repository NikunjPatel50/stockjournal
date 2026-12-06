"use server";

import { getCurrentUser } from "@/lib/session";
import {
  getUserSettingsByUserId,
  insertUserSettings,
  updateUserSettingsById,
} from "@/lib/db/user-settings";
import type { JournalTrade } from "@/lib/journal-types";
import { normalizeJournalTrade } from "@/lib/journal-types";
import { withoutPracticeOptions } from "@/lib/practice-options-trades";

type CloudRow = {
  journal_trades: unknown;
  journal_trades_updated_at: string | null;
};

function parseCloudTrades(raw: unknown): JournalTrade[] {
  if (!Array.isArray(raw)) return [];
  return withoutPracticeOptions(
    raw.map((t) => normalizeJournalTrade(t as JournalTrade))
  );
}

export async function fetchCloudJournalTrades(): Promise<
  | { ok: true; trades: JournalTrade[]; updatedAtMs: number }
  | { ok: false; error: string }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Not signed in" };
  }

  const data = await getUserSettingsByUserId(user.id);
  if (!data) {
    return { ok: true, trades: [], updatedAtMs: 0 };
  }

  const row = data as CloudRow;
  const updatedAtMs = row.journal_trades_updated_at
    ? Date.parse(row.journal_trades_updated_at)
    : 0;

  return {
    ok: true,
    trades: parseCloudTrades(row.journal_trades),
    updatedAtMs: Number.isFinite(updatedAtMs) ? updatedAtMs : 0,
  };
}

export async function saveCloudJournalTrades(
  trades: JournalTrade[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Not signed in" };
  }

  const now = new Date().toISOString();
  const payload = {
    journal_trades: withoutPracticeOptions(trades),
    journal_trades_updated_at: now,
  };

  const existing = await getUserSettingsByUserId(user.id);

  if (existing?.id) {
    await updateUserSettingsById(existing.id, payload);
  } else {
    await insertUserSettings(user.id, payload);
  }

  return { ok: true };
}