import { query } from "@/lib/db/pool";

export type ScreenerSnapshotRow = {
  snapshot_key: string;
  session_date: string;
  payload: unknown;
  updated_at: string;
};

export async function getScreenerSnapshot(key: string) {
  const { rows } = await query<ScreenerSnapshotRow>(
    `SELECT snapshot_key, session_date, payload, updated_at
     FROM public.screener_snapshots WHERE snapshot_key = $1`,
    [key]
  );
  return rows[0] ?? null;
}

export async function upsertScreenerSnapshot(row: {
  snapshot_key: string;
  session_date: string;
  payload: unknown;
}) {
  await query(
    `INSERT INTO public.screener_snapshots (snapshot_key, session_date, payload, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (snapshot_key) DO UPDATE SET
       session_date = EXCLUDED.session_date,
       payload = EXCLUDED.payload,
       updated_at = NOW()`,
    [row.snapshot_key, row.session_date, JSON.stringify(row.payload)]
  );
}