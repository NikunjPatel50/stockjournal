/** Practice options booked before the live TATAELXSI bull put. */
export const PRACTICE_OPTIONS_TRADE_IDS = new Set([
  "e63b9a6d-e838-43a3-83ee-c8b4bf70dd45",
  "cbd57f50-72cb-4ff5-a0b5-8bcf9fafa101",
  "a1718453-97fe-49d4-bd9a-f777db751443",
  "e8e82669-b2e1-4eef-81f1-5b01eb073761",
  "b79bf67a-a2ac-4de0-a2d7-73df5156b77d",
  "011352f6-a5db-4a1c-be2e-1cfde08766c7",
  "ce11ff3c-e08a-4c5b-b8e3-7e3e24d6be8e",
  "16fa2822-41e8-4c1d-b2b9-57c774fbad95",
  "5b66c13b-b575-4236-949a-3a061245d4df",
  "dff35d44-c187-43e6-a824-22c536232a6c",
  "6738ff39-f25b-477a-85c7-58a99200714e",
  "126356db-2fd6-41f1-83cb-5d9988eeaca1",
]);

export function withoutPracticeOptions<T extends { id: string }>(trades: T[]): T[] {
  return trades.filter((trade) => !PRACTICE_OPTIONS_TRADE_IDS.has(trade.id));
}
