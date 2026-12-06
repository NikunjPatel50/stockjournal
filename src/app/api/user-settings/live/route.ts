import { NextResponse } from "next/server";
import { getUserSettingsLiveRow } from "@/lib/db/user-settings";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const row = await getUserSettingsLiveRow(user.id);
  return NextResponse.json(row ?? {});
}