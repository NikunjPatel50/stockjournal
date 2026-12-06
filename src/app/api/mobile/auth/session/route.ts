import { NextResponse, type NextRequest } from "next/server";
import { getMobileUser } from "@/lib/mobile-bearer";

export async function GET(request: NextRequest) {
  const user = await getMobileUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user });
}