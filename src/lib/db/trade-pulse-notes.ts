import { query } from "@/lib/db/pool";

export type TradePulseNoteRow = {
  id: string;
  user_id: string;
  trade_id: string;
  ticker: string;
  note: string;
  primary_signal: string;
  pulse_date: string;
  market_snapshot: unknown;
  news_snapshot: unknown;
  generated_at: string;
  created_at: string;
};

export async function listTradePulseNotesForUserOnDate(
  userId: string,
  pulseDate: string
) {
  const { rows } = await query<TradePulseNoteRow>(
    `SELECT * FROM public.trade_pulse_notes
     WHERE user_id = $1 AND pulse_date = $2
     ORDER BY generated_at DESC`,
    [userId, pulseDate]
  );
  return rows;
}

export async function upsertTradePulseNote(row: {
  user_id: string;
  trade_id: string;
  ticker: string;
  note: string;
  primary_signal: string;
  pulse_date: string;
  market_snapshot: unknown;
  news_snapshot: unknown;
  generated_at: string;
}) {
  await query(
    `INSERT INTO public.trade_pulse_notes (
       user_id, trade_id, ticker, note, primary_signal, pulse_date,
       market_snapshot, news_snapshot, generated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)
     ON CONFLICT (user_id, trade_id, pulse_date) DO UPDATE SET
       ticker = EXCLUDED.ticker,
       note = EXCLUDED.note,
       primary_signal = EXCLUDED.primary_signal,
       market_snapshot = EXCLUDED.market_snapshot,
       news_snapshot = EXCLUDED.news_snapshot,
       generated_at = EXCLUDED.generated_at`,
    [
      row.user_id,
      row.trade_id,
      row.ticker,
      row.note,
      row.primary_signal,
      row.pulse_date,
      JSON.stringify(row.market_snapshot),
      JSON.stringify(row.news_snapshot),
      row.generated_at,
    ]
  );
}