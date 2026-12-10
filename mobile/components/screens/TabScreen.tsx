import { Pressable, StyleSheet, Text, useWindowDimensions, View, type RefreshControlProps } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { InstrumentSwitch, type SwitchValue } from "@/lib/instrument-mode";
import { useTheme } from "@/lib/theme-context";
import { radii, spacing } from "@/lib/theme";

export function TabScreen({
  title,
  subtitle,
  children,
  footer,
  refreshControl,
  instrument = false,
  desk,
  onDesk,
  onAdd,
  controls,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  instrument?: boolean | "summary" | "pnl";
  desk?: SwitchValue;
  onDesk?: (value: SwitchValue) => void;
  onAdd?: () => void;
  controls?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 768;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
      <View style={[styles.column, wide && styles.columnWide]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          {onAdd ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add trade"
              onPress={onAdd}
              style={[styles.add, { borderColor: colors.primary }]}
            >
              <Text style={[styles.addLabel, { color: colors.primary }]}>+</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>
        {instrument ? (
          <InstrumentSwitch
            includeSummary={instrument === "summary"}
            includePnl={instrument === "pnl"}
            value={desk}
            onChange={onDesk}
          />
        ) : null}
        {controls}
      </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 88 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        <View style={[styles.body, wide && styles.columnWide]}>{children}</View>
      </ScrollView>

      {footer ? (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          {footer}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function PlaceholderPanel({
  title,
  items,
  fill,
}: {
  title: string;
  items: string[];
  fill?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.panel,
        fill && styles.panelFill,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.panelTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      {items.map((item) => (
        <View key={item} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.rowText, { color: colors.muted }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    width: "100%",
  },
  header: {
    width: "100%",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 0,
    alignItems: "stretch",
  },
  column: {
    width: "100%",
    alignSelf: "stretch",
  },
  columnWide: {
    maxWidth: 760,
    alignSelf: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  title: {
    flex: 1,
    fontSize: 28,
    fontWeight: "500",
    letterSpacing: -0.6,
  },
  add: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  addLabel: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "400",
    marginTop: -1,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    letterSpacing: 0.1,
  },
  scroll: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
    width: "100%",
  },
  body: {
    flex: 1,
    width: "100%",
    minHeight: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  footer: {
    width: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
  },
  panel: {
    width: "100%",
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  panelFill: {
    flex: 1,
    minHeight: 280,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rowText: {
    fontSize: 14,
    flex: 1,
  },
});
