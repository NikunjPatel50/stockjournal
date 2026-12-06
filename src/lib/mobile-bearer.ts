import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { mapBetterAuthUser } from "@/lib/session";
import type { AppUser } from "@/lib/supabase/types";

export async function getMobileUser(
  request: NextRequest
): Promise<AppUser | null> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.toLowerCase().startsWith("bearer ")) return null;

  const session = await auth.api.getSession({
    headers: request.headers,
  });
  if (!session?.user) return null;
  return mapBetterAuthUser(session.user);
}