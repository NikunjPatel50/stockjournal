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
    return {
      error:
        typeof params.error_description === "string"
          ? params.error_description
          : String(params.error),
    };
  }

  const accessToken = params.access_token;
  if (typeof accessToken === "string" && accessToken.length > 0) {
    await saveSessionToken(accessToken);
    return {};
  }

  return { error: "No session token returned from sign-in." };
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

export function isGoogleCallbackUrl(url: string) {
  return (
    url.includes("/api/auth/callback") ||
    url.includes("/api/auth/mobile-callback") ||
    url.includes("/api/auth/app-return") ||
    url.includes("auth/callback")
  );
}