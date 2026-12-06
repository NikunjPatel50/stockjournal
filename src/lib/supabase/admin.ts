import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Agent, fetch as rawFetch } from "undici";
import { isJwtClockSkewError } from "@/lib/supabase/auth-errors";
import {
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
} from "@/lib/supabase/env";

/**
 * The API gateway exchanges `sb_secret_` for a short-lived JWT. PostgREST
 * intermittently rejects that token with "JWT issued at future" (PGRST303)
 * even though this client never minted a JWT. A later attempt on a new
 * connection usually reaches a healthy instance.
 *
 * Next's patched `fetch` memoizes a GET for the rest of the render, so a
 * retry through it replays the same 401. This uses undici directly.
 */
const JWT_SKEW_RETRY_MS = [200, 600, 1400, 3000, 6000];

function serviceRoleFetch(key: string): typeof fetch {
  return async (input, init) => {
    const send = async (attempt: number) => {
      const headers = new Headers(init?.headers);
      headers.set("apikey", key);
      // PostgREST prefers Authorization over apikey. Drop any bearer,
      // including a user session JWT forwarded from the page request,
      // so the gateway authenticates the service key.
      headers.delete("Authorization");
      headers.set("x-client-info", `stockjournal-admin/${attempt}`);
      const agent = new Agent({
        connect: { timeout: 10_000 },
        keepAliveTimeout: 1,
        keepAliveMaxTimeout: 1,
      });
      const response = await rawFetch(input as string | URL, {
        method: init?.method,
        headers,
        body: init?.body as import("undici").BodyInit | undefined,
        signal: init?.signal ?? undefined,
        redirect: init?.redirect,
        dispatcher: agent,
      });
      setTimeout(() => {
        void agent.close();
      }, 60_000);
      return response;
    };

    let response = await send(0);
    for (let attempt = 0; attempt < JWT_SKEW_RETRY_MS.length; attempt += 1) {
      if (response.status !== 401 && response.status !== 403) {
        return response as unknown as Response;
      }
      const body = await response.clone().text();
      if (!isJwtClockSkewError(body)) return response as unknown as Response;
      await new Promise((resolve) =>
        setTimeout(resolve, JWT_SKEW_RETRY_MS[attempt])
      );
      response = await send(attempt + 1);
    }
    return response as unknown as Response;
  };
}

/**
 * Auth admin client. The service key goes in `apikey` only.
 * Database reads stay on {@link createSupabaseAdminClient}.
 */
export function createSupabaseAuthAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey();

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: serviceRoleFetch(key),
    },
  });
}

/**
 * Service-role client for /admin (bypasses RLS). Server-only.
 * Sends the service key only in the `apikey` header.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey();

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      skipAutoInitialize: true,
    },
    global: {
      fetch: serviceRoleFetch(key),
    },
  });
}
