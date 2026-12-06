import { query } from "@/lib/db/pool";

export type UserSettingsRow = {
  id: string;
  user_id: string;
  full_name: string;
  handle: string;
  initials: string;
  currency: string;
  starting_balance: string;
  risk: unknown;
  customization: unknown;
  display: unknown;
  journal_trades: unknown;
  journal_trades_updated_at: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
};

const LIVE_COLUMNS =
  "journal_trades, journal_trades_updated_at, display, updated_at";

export async function getUserSettingsByUserId(userId: string) {
  const { rows } = await query<UserSettingsRow>(
    `SELECT * FROM public.user_settings WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function getUserSettingsLiveRow(userId: string) {
  const { rows } = await query<Pick<UserSettingsRow, "journal_trades" | "journal_trades_updated_at" | "display" | "updated_at">>(
    `SELECT ${LIVE_COLUMNS} FROM public.user_settings WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

export async function insertUserSettings(
  userId: string,
  patch: Partial<{
    journal_trades: unknown;
    journal_trades_updated_at: string;
    display: unknown;
    full_name: string;
  }>
) {
  const { rows } = await query<UserSettingsRow>(
    `INSERT INTO public.user_settings (user_id, journal_trades, journal_trades_updated_at, display, full_name)
     VALUES ($1, COALESCE($2::jsonb, '[]'::jsonb), $3, COALESCE($4::jsonb, '{}'::jsonb), COALESCE($5, ''))
     RETURNING *`,
    [
      userId,
      patch.journal_trades != null ? JSON.stringify(patch.journal_trades) : null,
      patch.journal_trades_updated_at ?? null,
      patch.display != null ? JSON.stringify(patch.display) : null,
      patch.full_name ?? null,
    ]
  );
  return rows[0]!;
}

export async function updateUserSettingsById(
  id: string,
  patch: Record<string, unknown>
) {
  const keys = Object.keys(patch);
  if (keys.length === 0) return;

  const sets: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  for (const key of keys) {
    const value = patch[key];
    if (key === "journal_trades" || key === "display" || key === "risk" || key === "customization") {
      sets.push(`${key} = $${i}::jsonb`);
      params.push(JSON.stringify(value));
    } else {
      sets.push(`${key} = $${i}`);
      params.push(value);
    }
    i += 1;
  }
  params.push(id);
  await query(
    `UPDATE public.user_settings SET ${sets.join(", ")} WHERE id = $${i}`,
    params
  );
}

export async function touchUserLastSeen(userId: string, at: string) {
  await query(
    `UPDATE public.user_settings SET last_seen_at = $2 WHERE user_id = $1`,
    [userId, at]
  );
}