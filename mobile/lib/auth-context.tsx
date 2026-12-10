import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as Linking from "expo-linking";
import { startAccountLiveSync, stopAccountLiveSync } from "./account-data";
import { clearBiometricSession, isBiometricLoginEnabled, saveBiometricSession } from "./biometric";
import {
  apiConfigured,
  apiFetch,
  loadSessionToken,
  saveSessionToken,
  type ApiUser,
} from "./api-client";
import { createSessionFromUrl, signInWithGoogleOAuth } from "./google-auth";

type MobileSession = {
  token: string;
  user: ApiUser;
};

type AuthContextValue = {
  session: MobileSession | null;
  user: ApiUser | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    name: string
  ) => Promise<{ error?: string; needsVerification?: boolean }>;
  verifyOtp: (email: string, token: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  signInWithBiometricSession: (refreshToken: string) => Promise<{ error?: string }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function loadSessionFromStorage(): Promise<MobileSession | null> {
  const token = await loadSessionToken();
  if (!token) return null;
  const response = await apiFetch("/api/mobile/auth/session");
  if (!response.ok) {
    await saveSessionToken(null);
    return null;
  }
  const body = (await response.json()) as { user: ApiUser };
  return { token, user: body.user };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<MobileSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!apiConfigured) {
      setLoading(false);
      return;
    }

    loadSessionFromStorage()
      .then((next) => {
        setSession(next);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      stopAccountLiveSync();
      return;
    }
    startAccountLiveSync(session.user.id);
    return () => stopAccountLiveSync();
  }, [session?.user?.id]);

  useEffect(() => {
    if (!apiConfigured) return;

    async function handleDeepLink(url: string) {
      const isCallback = url.includes("auth/callback") || url.includes("/api/auth/callback");
      const hasCredential = url.includes("code=") || url.includes("access_token=");
      if (!isCallback || !hasCredential) return;
      if (session) return;
      const result = await createSessionFromUrl(url);
      if (result.error) return;
      const next = await loadSessionFromStorage();
      if (next) {
        setSession(next);
        setLoading(false);
      }
    }

    Linking.getInitialURL().then((url) => {
      if (url) void handleDeepLink(url);
    });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleDeepLink(url);
    });

    return () => subscription.remove();
  }, [session]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!apiConfigured) {
      return { error: "Set EXPO_PUBLIC_APP_API_URL in mobile/.env." };
    }
    const response = await apiFetch("/api/mobile/auth/sign-in", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const body = (await response.json()) as {
      error?: string;
      needsVerification?: boolean;
      token?: string;
      user?: ApiUser;
    };
    if (!response.ok) return { error: body.error ?? "Sign in failed" };
    if (body.token && body.user) {
      await saveSessionToken(body.token);
      setSession({ token: body.token, user: body.user });
      setLoading(false);
    }
    return {};
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!apiConfigured) {
      return { error: "Set EXPO_PUBLIC_APP_API_URL in mobile/.env." };
    }
    const result = await signInWithGoogleOAuth();
    if (result.error) return result;
    const next = await loadSessionFromStorage();
    if (next) {
      setSession(next);
      setLoading(false);
      return {};
    }
    return { error: "No session token returned from sign-in." };
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      if (!apiConfigured) {
        return { error: "Set EXPO_PUBLIC_APP_API_URL in mobile/.env." };
      }
      const response = await apiFetch("/api/mobile/auth/sign-up", {
        method: "POST",
        body: JSON.stringify({ email, password, name }),
      });
      const body = (await response.json()) as { error?: string; needsVerification?: boolean };
      if (!response.ok) return { error: body.error ?? "Sign up failed" };
      return { needsVerification: true };
    },
    []
  );

  const verifyOtp = useCallback(async (email: string, token: string) => {
    if (!apiConfigured) {
      return { error: "Set EXPO_PUBLIC_APP_API_URL in mobile/.env." };
    }
    const response = await apiFetch("/api/mobile/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ email, otp: token }),
    });
    const body = (await response.json()) as {
      error?: string;
      token?: string;
      user?: ApiUser;
    };
    if (!response.ok) return { error: body.error ?? "Verification failed" };
    if (body.token && body.user) {
      await saveSessionToken(body.token);
      setSession({ token: body.token, user: body.user });
      setLoading(false);
    }
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (await isBiometricLoginEnabled()) {
      const token = await loadSessionToken();
      if (token) await saveBiometricSession(token);
    } else {
      await saveSessionToken(null);
    }
    setSession(null);
  }, []);

  const signInWithBiometricSession = useCallback(async (refreshToken: string) => {
    await saveSessionToken(refreshToken);
    const next = await loadSessionFromStorage();
    if (!next) return { error: "Saved session expired." };
    await clearBiometricSession();
    setSession(next);
    setLoading(false);
    return {};
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      configured: apiConfigured,
      signIn,
      signInWithGoogle,
      signUp,
      verifyOtp,
      signOut,
      signInWithBiometricSession,
    }),
    [session, loading, signIn, signInWithGoogle, signUp, verifyOtp, signOut, signInWithBiometricSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}