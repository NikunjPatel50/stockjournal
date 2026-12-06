import { getAppShellUser, getCurrentUser } from "@/lib/session";

export { getAppShellUser, getCurrentUser };

/** @deprecated Supabase removed — use Better Auth via server actions / session helpers. */
export async function createSupabaseServerClient(): Promise<never> {
  throw new Error(
    "createSupabaseServerClient is removed. Use @/lib/db and @/lib/session instead."
  );
}