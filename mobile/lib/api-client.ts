import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const SESSION_KEY = "stl_session_token";

const apiBase =
  process.env.EXPO_PUBLIC_APP_API_URL?.trim() ||
  process.env.EXPO_PUBLIC_OAUTH_START_URL?.replace(/\/api\/auth\/google.*/, "") ||
  "https://swingtradinglog.com";

export const apiConfigured = apiBase.length > 0;

const storage = Platform.OS === "web" ? AsyncStorage : SecureStore;

let memoryToken: string | null = null;

export async function loadSessionToken() {
  if (memoryToken) return memoryToken;
  if ("getItemAsync" in storage) {
    memoryToken = await storage.getItemAsync(SESSION_KEY);
  } else {
    memoryToken = await AsyncStorage.getItem(SESSION_KEY);
  }
  return memoryToken;
}

export async function saveSessionToken(token: string | null) {
  memoryToken = token;
  if (!token) {
    if ("deleteItemAsync" in storage) {
      await storage.deleteItemAsync(SESSION_KEY);
    } else {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
    return;
  }
  if ("setItemAsync" in storage) {
    await storage.setItemAsync(SESSION_KEY, token);
  } else {
    await AsyncStorage.setItem(SESSION_KEY, token);
  }
}

export function apiUrl(path: string) {
  return `${apiBase.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const token = await loadSessionToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(apiUrl(path), { ...init, headers });
}

export type ApiUser = {
  id: string;
  email: string | null;
  emailVerified: boolean;
  profile?: { name?: string | null } | null;
};