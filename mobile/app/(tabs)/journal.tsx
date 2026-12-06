import { useCallback, useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { TabScreen } from "@/components/screens/TabScreen";
import { Pager, usePagination } from "@/components/ui/pagination";
import { useTheme } from "@/lib/theme-context";
import { cardLift, radii, spacing } from "@/lib/theme";
import {
  cachedAccountData,
  formatDay,
  formatInr,
  loadAccountData,
  type MobileTrade,
} from "@/lib/account-data";
import { matchesInstrument, useInstrumentMode } from "@/lib/instrument-mode";
import { useAccountLive } from "@/lib/use-account-live";
import { JournalActions } from "@/components/journal/JournalActions";
import { JournalTradeSheet } from "@/components/journal/JournalTradeSheet";

export default function JournalScreen() {
  const { colors, isDark } = useTheme();
  const { mode } = useInstrumentMode();
  const [trades, setTrades] = useState<MobileTrade[]>(() => cachedAccountData()?.trades ?? []);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<MobileTrade | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const cached = cachedAccountData();
    if (cached) setTrades(cached.trades);
    const result = await loadAccountData();
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    setTrades(result.trades);
  }, []);

  useAccountLive(setTrades);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const visibleTrades = trades.filter((trade) => matchesInstrument(mode, trade.assetClass));
  const label = mode === "options" ? "Options" : "Stocks";
  const pager = usePagination(visibleTrades, 10, mode);

  return (
    <TabScreen
      title="Journal"
      subtitle={`${visibleTrades.length} ${label} Trade${visibleTrades.length === 1 ? "" : "s"}`}
      instrument
      onAdd={() => setAdding(true)}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={() => {
            setRefreshing(true);
            void load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {error ? <Text style={{ color: colors.loss }}>{error}</Text> : null}
      <View style={[{ borderRadius: radii.md, backgroundColor: colors.surface }, cardLift(isDark)]}>
      <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {pager.visible.map((trade, index) => (
          <View
            key={trade.id}
            style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={[styles.ticker, { color: colors.foreground }]}>{trade.ticker}</Text>
              <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
                {formatDay(trade.entryDate)} · {trade.direction} · {trade.status} · {trade.assetClass}
              </Text>
            </View>
            <Text numberOfLines={1} style={{ color: trade.pnl >= 0 ? colors.profit : colors.loss, fontWeight: "500", letterSpacing: 0.2, fontVariant: ["tabular-nums"], flexShrink: 0 }}>
              {formatInr(trade.pnl)}
            </Text>
            <JournalActions menu trade={trade} onEdit={setEditing} onChanged={() => void load()} />
          </View>
        ))}
        {visibleTrades.length === 0 && !error ? (
          <Text style={{ color: colors.muted, padding: spacing.md }}>No {label.toLowerCase()} trades on this account yet.</Text>
        ) : null}
        <Pager {...pager} style={styles.pager} />
      </View>
      </View>
      <JournalTradeSheet
        visible={adding || editing != null}
        trade={editing}
        assetClass={mode === "options" ? "Options" : "Equities"}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        onSaved={async () => {
          setAdding(false);
          setEditing(null);
          await load();
        }}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  ticker: { fontSize: 14, fontWeight: "600", letterSpacing: 0.6 },
  pager: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
});
