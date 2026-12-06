import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import {
  AuthBrandHeader,
  AuthCard,
  AuthFieldLabel,
  AuthShell,
} from "@/components/auth/AuthShell";
import { Button, Input } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { spacing } from "@/lib/theme";

export default function VerifyScreen() {
  const { colors } = useTheme();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const { verifyOtp } = useAuth();
  const [email, setEmail] = useState(emailParam ?? "");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setLoading(true);
    const result = await verifyOtp(email.trim(), otp.trim());
    setLoading(false);
    if (result.error) {
      Alert.alert("Verification failed", result.error);
      return;
    }
    router.replace("/(tabs)/dashboard");
  }

  return (
    <AuthShell>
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
            title="Verify your email"
            subtitle="Enter the 6-digit code we sent to your inbox."
          />

          <AuthCard>
            <AuthFieldLabel label="Email">
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
              />
            </AuthFieldLabel>

            <AuthFieldLabel label="Verification code">
              <Input
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit code"
                keyboardType="number-pad"
                maxLength={6}
              />
            </AuthFieldLabel>

            <Button label="Verify & continue" loading={loading} onPress={onSubmit} />

            <Text style={[styles.hint, { color: colors.muted }]}>
              Didn&apos;t get it? Check spam or sign up again from the web app.
            </Text>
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
  hint: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
});
