import {
  listTradePulseNotesForUserOnDate,
  upsertTradePulseNote as upsertTradePulseNoteRow,
} from "@/lib/db/trade-pulse-notes";
import {
  mapTradePulseNoteRow,
  pulseDateKey,
  toTradePulseNoteRow,
  type TradePulseNoteInsert,
  type TradePulseNoteRecord,
} from "@/lib/trade-pulse/note-types";

export async function upsertTradePulseNote(
  input: TradePulseNoteInsert
): Promise<TradePulseNoteRecord | null> {
  try {
    const row = toTradePulseNoteRow(input);
    await upsertTradePulseNoteRow({
      user_id: row.user_id,
      trade_id: row.trade_id,
      ticker: row.ticker,
      note: row.note,
      primary_signal: row.primary_signal,
      pulse_date: row.pulse_date,
      market_snapshot: row.market_snapshot,
      news_snapshot: row.news_snapshot,
      generated_at: row.generated_at,
    });

    const notes = await listTradePulseNotesForUserOnDate(
      row.user_id,
      row.pulse_date
    );
    const match = notes.find((n) => n.trade_id === row.trade_id);
    if (!match) return null;

    return mapTradePulseNoteRow(match as Parameters<typeof mapTradePulseNoteRow>[0]);
  } catch (err) {
    const message = err instanceof Error ? err.message : "upsert failed";
    console.error("[trade-pulse] upsert failed", message);
    return null;
  }
}

export async function fetchTradePulseNotesForUser(
  userId: string,
  pulseDate: string = pulseDateKey()
): Promise<TradePulseNoteRecord[]> {
  try {
    const data = await listTradePulseNotesForUserOnDate(userId, pulseDate);
    return data.map((row) =>
      mapTradePulseNoteRow(row as Parameters<typeof mapTradePulseNoteRow>[0])
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "fetch failed";
    console.error("[trade-pulse] fetch failed", message);
    return [];
  }
}

export async function fetchTodayTradePulseNotesForUser(
  userId: string,
  asOf: Date = new Date()
): Promise<TradePulseNoteRecord[]> {
  return fetchTradePulseNotesForUser(userId, pulseDateKey(asOf));
}