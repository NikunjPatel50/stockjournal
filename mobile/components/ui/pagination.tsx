import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";
import { spacing } from "@/lib/theme";

export function usePagination<T>(items: T[], pageSize: number, resetKey?: unknown) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, pages - 1);

  useEffect(() => {
    setPage(0);
  }, [resetKey]);

  return {
    visible: items.slice(current * pageSize, current * pageSize + pageSize),
    page: current,
    pages,
    total: items.length,
    pageSize,
    setPage,
  };
}

export function Pager({
  page,
  pages,
  total,
  pageSize,
  setPage,
  style,
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  setPage: (page: number) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  if (pages <= 1) return null;
  const first = page === 0;
  const last = page >= pages - 1;

  return (
    <View style={[styles.pager, { borderTopColor: colors.border }, style]}>
      <Text numberOfLines={1} style={[styles.range, { color: colors.muted }]}>
        {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}
      </Text>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous page"
          disabled={first}
          onPress={() => setPage(page - 1)}
          hitSlop={4}
          style={[styles.button, { borderColor: colors.border, backgroundColor: colors.background, opacity: first ? 0.4 : 1 }]}
        >
          <ChevronLeft color={colors.foreground} size={16} strokeWidth={2} />
        </Pressable>
        <Text style={[styles.count, { color: colors.foreground }]}>
          {page + 1} / {pages}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next page"
          disabled={last}
          onPress={() => setPage(page + 1)}
          hitSlop={4}
          style={[styles.button, { borderColor: colors.border, backgroundColor: colors.background, opacity: last ? 0.4 : 1 }]}
        >
          <ChevronRight color={colors.foreground} size={16} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  range: { flex: 1, marginRight: spacing.sm, fontSize: 12, fontVariant: ["tabular-nums"] },
  controls: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  count: { fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  button: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
