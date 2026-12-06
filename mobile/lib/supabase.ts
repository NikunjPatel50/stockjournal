import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** SecureStore rejects values over 2048 bytes. A Supabase session is larger, so it never survived a reload. */
const CHUNK = 1800;

async function deleteQuietly(key: string) {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Missing keys throw on some iOS versions.
  }
}

const ExpoSecureStoreAdapter = {
  async getItem(key: string) {
    const direct = await SecureStore.getItemAsync(key);
    if (direct) return direct;

    const countRaw = await SecureStore.getItemAsync(`${key}.count`);
    const count = Number(countRaw);
    if (!countRaw || !Number.isFinite(count) || count <= 0) return null;

    const parts: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const part = await SecureStore.getItemAsync(`${key}.${index}`);
      if (part == null) return null;
      parts.push(part);
    }
    return parts.join("");
  },
  async setItem(key: string, value: string) {
    await this.removeItem(key);
    if (value.length <= CHUNK) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const count = Math.ceil(value.length / CHUNK);
    await SecureStore.setItemAsync(`${key}.count`, String(count));
    for (let index = 0; index < count; index += 1) {
      await SecureStore.setItemAsync(`${key}.${index}`, value.slice(index * CHUNK, (index + 1) * CHUNK));
    }
  },
  async removeItem(key: string) {
    const countRaw = await SecureStore.getItemAsync(`${key}.count`);
    const count = Number(countRaw);
    await deleteQuietly(key);
    await deleteQuietly(`${key}.count`);
    if (!Number.isFinite(count) || count <= 0) return;
    await Promise.all(Array.from({ length: count }, (_, index) => deleteQuietly(`${key}.${index}`)));
  },
};

const storageAdapter =
  Platform.OS === "web" ? AsyncStorage : ExpoSecureStoreAdapter;

export const supabaseConfigured =
  supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

/** Latest user JWT. Publishable keys must not be sent as Bearer on REST, or RLS returns no rows. */
let accessToken: string | null = null;

function requestUrl(input: RequestInfo | URL) {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function mobileFetch(key: string): typeof fetch {
  const publishableBearer = `Bearer ${key}`;
  const stripPublishable = key.startsWith("sb_publishable_");
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    if (!headers.has("apikey")) headers.set("apikey", key);
    const url = requestUrl(input as RequestInfo);
    const isAuth = url.includes("/auth/v1");
    if (!isAuth && accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    } else if (stripPublishable && headers.get("Authorization") === publishableBearer) {
      headers.delete("Authorization");
    }
    return fetch(input, { ...init, headers });
  };
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: {
    fetch: mobileFetch(supabaseAnonKey),
  },
  auth: {
    storage: storageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

function rememberAccessToken(token: string | null) {
  accessToken = token;
}

void supabase.auth.getSession().then(({ data }) => {
  rememberAccessToken(data.session?.access_token ?? null);
});
supabase.auth.onAuthStateChange((_event, session) => {
  rememberAccessToken(session?.access_token ?? null);
});

const refreshState = globalThis as { __stlAuthRefresh?: boolean };
if (Platform.OS !== "web" && !refreshState.__stlAuthRefresh) {
  refreshState.__stlAuthRefresh = true;
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
