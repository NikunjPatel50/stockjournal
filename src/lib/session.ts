import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { AppUser } from "@/lib/supabase/types";

export function mapBetterAuthUser(user: {
  id: string;
  email: string;
  name?: string | null;
  emailVerified: boolean;
  createdAt: Date;
}): AppUser {
  return {
    id: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt.toISOString(),
    profile: { name: user.name ?? null },
  };
}

async function sessionFromHeaders(headerList?: Headers) {
  const h = headerList ?? (await headers());
  return auth.api.getSession({ headers: h });
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const session = await sessionFromHeaders();
  if (!session?.user) return null;
  return mapBetterAuthUser(session.user);
}

export async function getAppShellUser(): Promise<AppUser | null> {
  return getCurrentUser();
}

export async function getSessionTokenFromHeaders(headerList?: Headers) {
  const session = await sessionFromHeaders(headerList);
  return session?.session?.token ?? null;
}