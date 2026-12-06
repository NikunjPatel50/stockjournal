import { Pressable, StyleSheet, Text, View } from "react-native";
import { Fingerprint, ScanFace } from "lucide-react-native";
import { BrandBullLogo } from "@/components/brand/BrandBullLogo";
import { Button } from "@/components/ui/primitives";
import { biometricLabel } from "@/lib/biometric";
import { useBiometricLock } from "@/lib/biometric-lock";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { spacing } from "@/lib/theme";

export function BiometricLockScreen() {
  const { colors } = useTheme();
  const { locked, ready, kind, unlocking, error, unlock } = useBiometricLock();
  const { signOut } = useAuth();

  if (!ready || !locked) return null;

  const label = biometricLabel(kind);
  const Icon = kind === "face" ? ScanFace : Fingerprint;

  return (
    <View
      accessibilityViewIsModal
      style={[styles.overlay, { backgroundColor: colors.background }]}
    >
      <View style={styles.body}>
        <View style={[styles.mark, { backgroundColor: "#0f1419" }]}>
          <BrandBullLogo style={styles.bull} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>SwingTradingLog</Text>
        <Text style={[styles.copy, { color: colors.muted }]}>
          Unlock with {label} to open your journal.
        </Text>
        {error ? <Text style={[styles.error, { color: colors.loss }]}>{error}</Text> : null}
        <Button
          label={unlocking ? `Waiting for ${label}` : `Unlock with ${label}`}
          loading={unlocking}
          onPress={() => void unlock()}
          style={styles.button}
        />
        <Pressable onPress={() => void signOut()} hitSlop={12} style={styles.alt}>
          <Icon color={colors.muted} size={16} />
          <Text style={[styles.altText, { color: colors.muted }]}>Use another account</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  body: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: spacing.md,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  bull: { width: 56, height: 33 },
  title: { fontSize: 22, fontWeight: "700" },
  copy: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  error: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  button: { alignSelf: "stretch", minHeight: 48 },
  alt: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  altText: { fontSize: 13, fontWeight: "600" },
});
