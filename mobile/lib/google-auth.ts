import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import { saveSessionToken } from "./api-client";

WebBrowser.maybeCompleteAuthSession();

/** Deep link when the installed app is opened from OAuth. */
export const MOBILE_AUTH_DEEP_LINK = "swingtradinglog://auth/callback";

/** Where the installed app / Expo Go should receive the auth code. */
export function getAppReturnUrl() {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return Linking.createURL("auth/callback");
  }
  return MOBILE_AUTH_DEEP_LINK;
}

export function getGoogleOAuthRedirectUri() {
  const fromEnv = process.env.EXPO_PUBLIC_OAUTH_REDIRECT_URL?.trim();
  const bridge = fromEnv || "https://swingtradinglog.com/api/auth/callback";
  const redirect = new URL(bridge);
  redirect.searchParams.set("app_redirect", getAppReturnUrl());
  return redirect.toString();
}

export function getGoogleRedirectUri() {
  return getGoogleOAuthRedirectUri();
}

function normalizeAuthCallbackUrl(url: string) {
  if (url.startsWith("intent://")) {
    return `swingtradinglog://${url.slice("intent://".length).split("#")[0]}`;
  }
  return url;
}

export async function createSessionFromUrl(
  url: string
): Promise<{ error?: string }> {
  const { params, errorCode } = QueryParams.getQueryParams(normalizeAuthCallbackUrl(url));

  if (errorCode) {
    return { error: errorCode };
  }

  if (params.error) {
    const code = String(params.error);
    if (code === "exchange_failed") {
      return { error: "Could not complete Google sign-in. Try again or use email and password." };
    }
    return {
      error:
        typeof params.error_description === "string"
          ? params.error_description
          : code,
    };
  }

  const accessToken =
    (typeof params.access_token === "string" && params.access_token) ||
    (typeof params.token === "string" && params.token) ||
    parseAccessTokenFromHash(url);

  if (typeof accessToken === "string" && accessToken.length > 0) {
    await saveSessionToken(accessToken);
    return {};
  }

  if (typeof params.code === "string" && params.code.length > 0) {
    return {
      error:
        "Sign-in was interrupted before the server could finish. Try again and wait for the page to complete.",
    };
  }

  return { error: "No session token returned from sign-in." };
}

function parseAccessTokenFromHash(url: string) {
  const hashIndex = url.indexOf("#");
  if (hashIndex === -1) return null;
  const hash = url.slice(hashIndex + 1);
  const hashParams = new URLSearchParams(hash);
  return hashParams.get("access_token") || hashParams.get("token");
}

/** Deep links back into the app — not HTTPS OAuth callback handlers on the server. */
export function isAppAuthReturnUrl(url: string) {
  if (url.startsWith("intent://")) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "swingtradinglog:") return true;
    if (parsed.protocol === "exp:" || parsed.protocol === "exps:") {
      return parsed.pathname.includes("/auth/callback");
    }
  } catch {
    // Non-standard URLs are handled below.
  }
  return (
    url.startsWith(MOBILE_AUTH_DEEP_LINK) ||
    (url.includes("auth/callback") &&
      !url.includes("/api/auth/callback/google") &&
      !url.startsWith("http"))
  );
}

export async function signInWithGoogleOAuth(): Promise<{ error?: string }> {
  const start =
    process.env.EXPO_PUBLIC_OAUTH_START_URL?.trim() ||
    "https://swingtradinglog.com/api/auth/google?mobile=1";
  return openGoogleSignIn(start);
}

type GoogleSignInRequest = {
  url: string;
  finish: (result: { error?: string }) => void;
};

let pendingSignIn: ((request: GoogleSignInRequest) => void) | null = null;

export function setGoogleSignInHandler(
  handler: ((request: GoogleSignInRequest) => void) | null
) {
  pendingSignIn = handler;
}

function openGoogleSignIn(url: string): Promise<{ error?: string }> {
  if (Platform.OS === "android") {
    return openAndroidGoogleSignIn(url);
  }
  return openInAppGoogleSignIn(url);
}

async function openAndroidGoogleSignIn(url: string): Promise<{ error?: string }> {
  try {
    const result = await WebBrowser.openAuthSessionAsync(url, getAppReturnUrl(), {
      showInRecents: false,
      createTask: false,
      preferEphemeralSession: true,
    });
    if (result.type === "cancel" || result.type === "dismiss") {
      return { error: "Google sign-in was cancelled." };
    }
    if (result.type === "success" && "url" in result && result.url) {
      return createSessionFromUrl(result.url);
    }
  } catch {
    // Fall through to the in-app sheet.
  }
  return openInAppGoogleSignIn(url);
}

function openInAppGoogleSignIn(url: string): Promise<{ error?: string }> {
  return new Promise((resolve) => {
    if (!pendingSignIn) {
      resolve({
        error:
          "Google sign-in could not open. Close the app fully, reopen it, and try again — or use email and password.",
      });
      return;
    }
    pendingSignIn({ url, finish: resolve });
  });
}

/** @deprecated Prefer {@link isAppAuthReturnUrl} for WebView interception. */
export function isGoogleCallbackUrl(url: string) {
  return isAppAuthReturnUrl(url);
}