import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { useTheme } from "@/lib/theme-context";
import { radii } from "@/lib/theme";

type GoogleSignInButtonProps = {
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function GoogleSignInButton({
  loading,
  disabled,
  onPress,
}: GoogleSignInButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
        },
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.foreground} />
      ) : (
        <>
          <GoogleIcon size={18} />
          <Text style={[styles.label, { color: colors.foreground }]}>
            Continue with Google
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.88,
  },
});
