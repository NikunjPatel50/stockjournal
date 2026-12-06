"use server";

import { getCurrentUser } from "@/lib/session";
import {
  getUserSettingsByUserId,
  touchUserLastSeen,
  updateUserSettingsById,
} from "@/lib/db/user-settings";

function asDisplay(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return { ...(value as Record<string, unknown>) };
}

export async function touchLastSeen() {
  const user = await getCurrentUser();
  if (!user) return;

  const now = new Date().toISOString();
  const row = await getUserSettingsByUserId(user.id);
  if (!row) return;

  await touchUserLastSeen(user.id, now);
  const display = asDisplay(row.display);
  await updateUserSettingsById(row.id, {
    display: { ...display, last_seen_at: now },
  });
}