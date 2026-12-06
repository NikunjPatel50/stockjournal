import { NextResponse, type NextRequest } from "next/server";
import {
  getUserSettingsByUserId,
  getUserSettingsLiveRow,
  insertUserSettings,
  updateUserSettingsById,
} from "@/lib/db/user-settings";
import { getMobileUser } from "@/lib/mobile-bearer";

export async function GET(request: NextRequest) {
  const user = await getMobileUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const row = await getUserSettingsLiveRow(user.id);
  return NextResponse.json(row ?? {});
}

export async function PATCH(request: NextRequest) {
  const user = await getMobileUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    journal_trades?: unknown;
    display?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const existing = await getUserSettingsByUserId(user.id);
  const patch: Record<string, unknown> = {};
  if (body.journal_trades !== undefined) {
    patch.journal_trades = body.journal_trades;
    patch.journal_trades_updated_at = now;
  }
  if (body.display !== undefined) {
    const current =
      existing?.display &&
      typeof existing.display === "object" &&
      !Array.isArray(existing.display)
        ? { ...(existing.display as Record<string, unknown>) }
        : {};
  const incoming =
      body.display && typeof body.display === "object" && !Array.isArray(body.display)
        ? (body.display as Record<string, unknown>)
        : {};
    patch.display = { ...current, ...incoming };
  }

  if (existing?.id) {
    await updateUserSettingsById(existing.id, patch);
  } else {
    await insertUserSettings(user.id, {
      journal_trades: body.journal_trades,
      journal_trades_updated_at: now,
      display: body.display,
    });
  }

  const row = await getUserSettingsLiveRow(user.id);
  return NextResponse.json(row ?? {});
}