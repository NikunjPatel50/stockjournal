import { useState } from "react";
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
import {
  AuthBrandHeader,
  AuthCard,
  AuthDivider,
  AuthFieldLabel,
  AuthShell,
} from "@/components/auth/AuthShell";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button, Input } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { spacing } from "@/lib/theme";

export default function SignupScreen() {
  const { colors } = useTheme();
  const { signUp, signInWithGoogle } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function onGoogleSignIn() {
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    setGoogleLoading(false);
    if (result.error) {
      if (result.error !== "Google sign-in was cancelled.") {
        Alert.alert("Google sign-in failed", result.error);
      }
      return;
    }
    router.replace("/(tabs)/dashboard");
  }

  async function onSubmit() {
    if (password.length < 8) {
      Alert.alert("Password too short", "Use at least 8 characters.");
      return;
    }
    setLoading(true);
    const result = await signUp(email.trim(), password, name.trim());
    setLoading(false);
    if (result.error) {
      Alert.alert("Sign up failed", result.error);
      return;
    }
    if (result.needsVerification) {
      router.push({ pathname: "/verify", params: { email: email.trim() } });
    }
  }

  return (
    <AuthShell
      footer={
        <View style={styles.signInRow}>
          <Text style={[styles.muted, { color: colors.muted }]}>Have an account?</Text>
          <Link href="/login" asChild>
            <Pressable>
              <Text style={[styles.link, { color: colors.primary }]}>Sign in</Text>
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
            title="Create account"
            subtitle="Free beta — same login works on web and mobile."
          />

          <AuthCard>
            <GoogleSignInButton
              loading={googleLoading}
              disabled={loading}
              onPress={onGoogleSignIn}
            />

            <AuthDivider label="or sign up with email" />

            <AuthFieldLabel label="Full name">
              <Input
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                autoComplete="name"
                textContentType="name"
              />
            </AuthFieldLabel>

            <AuthFieldLabel label="Email">
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
              />
            </AuthFieldLabel>

            <AuthFieldLabel label="Password">
              <Input
                value={password}
                onChangeText={setPassword}
                placeholder="Min 8 characters"
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
              />
            </AuthFieldLabel>

            <Button
              label="Create account"
              loading={loading}
              disabled={googleLoading}
              onPress={onSubmit}
            />
          </AuthCard>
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
  },
  signInRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  muted: {
    fontSize: 14,
  },
  link: {
    fontSize: 14,
    fontWeight: "700",
  },
});
