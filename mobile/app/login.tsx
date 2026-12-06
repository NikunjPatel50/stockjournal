import { useCallback, useEffect, useState } from "react";
import { Link, router } from "expo-router";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Check, Fingerprint, Lock, Mail, ScanFace } from "lucide-react-native";
import {
  AuthBrandHeader,
  AuthCard,
  AuthDivider,
  AuthFieldLabel,
  AuthInput,
  AuthSecurityNote,
  AuthShell,
} from "@/components/auth/AuthShell";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/primitives";
import {
  authenticateWithBiometrics,
  biometricLabel,
  canUseBiometrics,
  disableBiometricLogin,
  enableBiometricLogin,
  getBiometricCredentials,
  getBiometricKind,
  type BiometricKind,
} from "@/lib/biometric";
import { apiFetch, loadSessionToken } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { radii, spacing } from "@/lib/theme";

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn, signInWithGoogle, signInWithBiometricSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [biometricKind, setBiometricKind] = useState<BiometricKind>("none");
  const [rememberBiometric, setRememberBiometric] = useState(true);

  const refreshBiometric = useCallback(async () => {
    const ready = await canUseBiometrics();
    const kind = ready ? await getBiometricKind() : "none";
    const saved = ready ? await getBiometricCredentials() : null;
    setBiometricSupported(ready);
    setBiometricKind(kind);
    setBiometricReady(saved != null);
    if (saved?.email) setEmail(saved.email);
  }, []);

  useEffect(() => {
    void refreshBiometric();
  }, [refreshBiometric]);

  async function applyBiometricChoice(accountEmail: string, accountPassword?: string) {
    if (!biometricSupported) return;
    if (!rememberBiometric) {
      await disableBiometricLogin();
      return;
    }
    const result = await enableBiometricLogin(accountEmail, accountPassword);
    if (result.error) Alert.alert("Could not turn on biometrics", result.error);
  }

  async function onSubmit() {
    setLoading(true);
    const trimmed = email.trim();
    const result = await signIn(trimmed, password);
    if (result.error) {
      setLoading(false);
      Alert.alert("Sign in failed", result.error);
      return;
    }
    await applyBiometricChoice(trimmed, password);
    setLoading(false);
  }

  async function onBiometricSignIn() {
    setBiometricLoading(true);
    const auth = await authenticateWithBiometrics();
    if ("cancelled" in auth) {
      setBiometricLoading(false);
      return;
    }
    if ("error" in auth) {
      setBiometricLoading(false);
      Alert.alert("Biometrics failed", auth.error);
      return;
    }
    const saved = await getBiometricCredentials();
    if (!saved) {
      setBiometricLoading(false);
      setBiometricReady(false);
      Alert.alert("Sign in once more", "Sign in with Google or email and keep the biometric box ticked.");
      return;
    }
    let result: { error?: string } = { error: "Saved sign-in expired." };
    if (saved.refreshToken) result = await signInWithBiometricSession(saved.refreshToken);
    if (result.error && saved.password) result = await signIn(saved.email, saved.password);
    setBiometricLoading(false);
    if (result.error) {
      setBiometricReady(false);
      Alert.alert("Sign in once more", "Your saved sign-in expired. Sign in again and keep the biometric box ticked.");
      return;
    }
    router.replace("/(tabs)/dashboard");
  }

  async function onGoogleSignIn() {
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setGoogleLoading(false);
      if (result.error !== "Google sign-in was cancelled.") {
        Alert.alert("Google sign-in failed", result.error);
      }
      return;
    }
    const token = await loadSessionToken();
    if (token) {
      const me = await apiFetch("/api/mobile/auth/session");
      if (me.ok) {
        const body = (await me.json()) as { user?: { email?: string | null } };
        if (body.user?.email) await applyBiometricChoice(body.user.email);
      }
    }
    setGoogleLoading(false);
    router.replace("/(tabs)/dashboard");
  }

  const label = biometricLabel(biometricKind);
  const BiometricIcon = biometricKind === "face" ? ScanFace : Fingerprint;
  const busy = loading || googleLoading || biometricLoading;

  return (
    <AuthShell
      footer={
        <View style={styles.signUpRow}>
          <Text style={[styles.muted, { color: colors.muted }]}>New here?</Text>
          <Link href="/signup" asChild>
            <Pressable>
              <Text style={[styles.link, { color: colors.primary }]}>Create account</Text>
            </Pressable>
          </Link>
        </View>
      }
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AuthBrandHeader
            title="Sign in"
            subtitle="Use the account you use on swingtradinglog.com."
          />

          <AuthCard>
            {biometricReady ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Sign in with ${label}`}
                  disabled={busy}
                  onPress={() => void onBiometricSignIn()}
                  style={[
                    styles.biometric,
                    {
                      backgroundColor: colors.glow,
                      borderColor: colors.primary,
                      opacity: busy ? 0.55 : 1,
                    },
                  ]}
                >
                  <BiometricIcon color={colors.primary} size={20} strokeWidth={1.75} />
                  <Text style={[styles.biometricLabel, { color: colors.foreground }]}>
                    {biometricLoading ? `Checking ${label}…` : `Sign in with ${label}`}
                  </Text>
                </Pressable>
                <AuthDivider label="or" />
              </>
            ) : null}

            <GoogleSignInButton
              loading={googleLoading}
              disabled={loading || biometricLoading}
              onPress={onGoogleSignIn}
            />

            <AuthDivider label="or with email" />

            <AuthFieldLabel label="Email">
              <AuthInput
                icon={Mail}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
              />
            </AuthFieldLabel>

            <AuthFieldLabel label="Password">
              <AuthInput
                icon={Lock}
                secure
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={() => void onSubmit()}
              />
            </AuthFieldLabel>

            {biometricSupported ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberBiometric }}
                onPress={() => setRememberBiometric((value) => !value)}
                hitSlop={6}
                style={styles.checkRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    rememberBiometric
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  {rememberBiometric ? <Check color={colors.primaryForeground} size={13} strokeWidth={3} /> : null}
                </View>
                <View style={styles.checkText}>
                  <Text style={[styles.checkLabel, { color: colors.foreground }]}>
                    Use {label} to sign in next time
                  </Text>
                  <Text style={[styles.checkHint, { color: colors.muted }]}>
                    Works with Google or email sign-in.
                  </Text>
                </View>
              </Pressable>
            ) : null}

            <Button
              label="Sign in"
              loading={loading}
              disabled={googleLoading || biometricLoading}
              onPress={() => void onSubmit()}
              style={styles.submit}
            />
          </AuthCard>

          <AuthSecurityNote text="Secured with encrypted sign-in. Your journal, P/L, and calendar sync with the web desk after you sign in." />
        </ScrollView>
      </KeyboardAvoidingView>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    width: "100%",
  },
  scroll: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
    width: "100%",
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: { flex: 1, gap: 1 },
  checkLabel: { fontSize: 14, fontWeight: "600" },
  checkHint: { fontSize: 12 },
  submit: {
    minHeight: 48,
    borderRadius: radii.md,
    marginTop: 4,
  },
  biometric: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
  },
  biometricLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  signUpRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  muted: {
    fontSize: 13,
  },
  link: {
    fontSize: 13,
    fontWeight: "600",
  },
});
