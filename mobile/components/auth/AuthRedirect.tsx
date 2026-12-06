import { useEffect } from "react";
import { useRouter, useSegments } from "expo-router";
import { useAuth } from "@/lib/auth-context";

/** Keeps auth screens and tabs in sync with the Supabase session. */
export function AuthRedirect() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const root = segments[0];
    const inTabs = root === "(tabs)";
    const inAuthCallback = root === "auth";
    const onGateScreen =
      !root ||
      root === "login" ||
      root === "signup" ||
      root === "verify";

    if (session && (onGateScreen || inAuthCallback)) {
      router.replace("/(tabs)/dashboard");
      return;
    }

    if (!session && inTabs) {
      router.replace("/login");
    }
  }, [loading, router, segments, session]);

  return null;
}
