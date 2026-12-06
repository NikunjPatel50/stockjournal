import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Eye, EyeOff, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { BrandBullLogo } from "@/components/brand/BrandBullLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useTheme } from "@/lib/theme-context";
import { radii, spacing } from "@/lib/theme";

export function AuthShell({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { colors } = useTheme();

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.fill}>
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <View style={styles.brand}>
            <View style={styles.mark}>
              <BrandBullLogo style={styles.markLogo} />
            </View>
            <Text style={[styles.brandName, { color: colors.foreground }]}>SwingTradingLog</Text>
          </View>
          <ThemeToggle />
        </View>

        <View style={styles.body}>{children}</View>

        {footer ? (
          <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

export function AuthCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function AuthBrandHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.header}>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>
    </View>
  );
}

export function AuthDivider({ label = "or" }: { label?: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.dividerRow}>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Text style={[styles.dividerText, { color: colors.muted }]}>{label}</Text>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
    </View>
  );
}

export function AuthFieldLabel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      {children}
    </View>
  );
}

export function AuthInput({
  icon: Icon,
  secure = false,
  ...props
}: TextInputProps & { icon: LucideIcon; secure?: boolean }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);

  return (
    <View
      style={[
        styles.inputWrap,
        {
          backgroundColor: colors.background,
          borderColor: focused ? colors.primary : colors.border,
        },
      ]}
    >
      <Icon color={focused ? colors.primary : colors.muted} size={17} strokeWidth={1.75} />
      <TextInput
        {...props}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={hidden}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        style={[styles.input, { color: colors.foreground }]}
      />
      {secure ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? "Show password" : "Hide password"}
          hitSlop={10}
          onPress={() => setHidden((value) => !value)}
        >
          {hidden ? (
            <Eye color={colors.muted} size={17} strokeWidth={1.75} />
          ) : (
            <EyeOff color={colors.muted} size={17} strokeWidth={1.75} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function AuthSecurityNote({ text }: { text: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.note}>
      <ShieldCheck color={colors.muted} size={14} strokeWidth={1.75} />
      <Text style={[styles.noteText, { color: colors.muted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    width: "100%",
  },
  topBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#0f1419",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  markLogo: {
    width: 28,
    height: 17,
  },
  brandName: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  body: {
    flex: 1,
    width: "100%",
  },
  footer: {
    width: "100%",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  card: {
    width: "100%",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  header: {
    width: "100%",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  field: {
    gap: 6,
    width: "100%",
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  inputWrap: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    minHeight: 46,
    fontSize: 15,
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
