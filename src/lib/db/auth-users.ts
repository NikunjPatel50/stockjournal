import { query } from "@/lib/db/pool";

export type AuthUserMeta = {
  id: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Reads Better Auth users (better_auth schema via search_path). */
export async function listAuthUsers(limit = 500): Promise<AuthUserMeta[]> {
  const { rows } = await query<{
    id: string;
    email: string;
    name: string | null;
    emailVerified: boolean;
    createdAt: Date | string;
    updatedAt: Date | string;
  }>(
    `SELECT id, email, name, "emailVerified", "createdAt", "updatedAt"
     FROM "user"
     ORDER BY "createdAt" DESC
     LIMIT $1`,
    [limit]
  );

  return rows.map((row) => ({
    id: row.id,
    email: row.email?.trim() || null,
    name: row.name,
    emailVerified: Boolean(row.emailVerified),
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }));
}

export async function getAuthUserLastSignIn(userId: string): Promise<string | null> {
  const { rows } = await query<{ updatedAt: Date | string }>(
    `SELECT "updatedAt" FROM "session" WHERE "userId" = $1 ORDER BY "updatedAt" DESC LIMIT 1`,
    [userId]
  );
  if (!rows[0]) return null;
  return new Date(rows[0].updatedAt).toISOString();
}