import { listTradePulseNotesForUserOnDate } from "@/lib/db/trade-pulse-notes";
import { getCurrentUser } from "@/lib/session";
import {
  mapTradePulseNoteRow,
  pulseDateKey,
  type TradePulseNoteRecord,
} from "@/lib/trade-pulse/note-types";

export async function fetchCurrentUserTradePulseNotes(
  asOf: Date = new Date()
): Promise<TradePulseNoteRecord[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const pulseDate = pulseDateKey(asOf);
  const data = await listTradePulseNotesForUserOnDate(user.id, pulseDate);

  return data.map((row) =>
    mapTradePulseNoteRow(row as Parameters<typeof mapTradePulseNoteRow>[0])
  );
}