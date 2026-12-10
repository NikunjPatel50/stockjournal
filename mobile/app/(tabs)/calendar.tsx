import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { TabScreen } from "@/components/screens/TabScreen";
import { Pager, usePagination } from "@/components/ui/pagination";
import { useTheme } from "@/lib/theme-context";
import { cardLift, radii, spacing } from "@/lib/theme";
import { cachedAccountData, formatInr, loadAccountData, type MobileTrade, type PnlEntry } from "@/lib/account-data";
import { isPnlTradeOpen } from "@/lib/pnl-tracker";
import { matchesInstrument, useInstrumentMode, type SwitchValue } from "@/lib/instrument-mode";
import { useAccountLive } from "@/lib/use-account-live";
import { JournalActions } from "@/components/journal/JournalActions";
import { JournalTradeSheet } from "@/components/journal/JournalTradeSheet";
import { PnlTradeActions } from "@/components/pnl/PnlTradeActions";
import { AddTradeSheet } from "@/app/(tabs)/pnl";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function ymd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
}

function ymdFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function realizedDate(trade: MobileTrade) {
  return ymd(trade.exitDate) || ymd(trade.entryDate);
}

function shortInr(value: number) {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 100000) return `${sign}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${sign}${Math.round(abs)}`;
}

export default function CalendarScreen() {
  const { colors, isDark } = useTheme();
  const { mode } = useInstrumentMode();
  const [view, setView] = useState<SwitchValue>(mode);
  const [trades, setTrades] = useState<MobileTrade[]>(() => cachedAccountData()?.trades ?? []);
  const [pnlTrades, setPnlTrades] = useState<PnlEntry[]>(() => cachedAccountData()?.pnl ?? []);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<MobileTrade | null>(null);
  const [editingPnl, setEditingPnl] = useState<PnlEntry | null>(null);

  const load = useCallback(async () => {
    const cached = cachedAccountData();
    if (cached) {
      setTrades(cached.trades);
      setPnlTrades(cached.pnl);
    }
    const result = await loadAccountData();
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    setTrades(result.trades);
    setPnlTrades(result.pnl);
  }, []);

  useAccountLive(setTrades, setPnlTrades);

  useEffect(() => {
    setView((current) => (current === "pnl" ? current : mode));
  }, [mode]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const showingPnl = view === "pnl";
  const entries = useMemo(() => {
    if (view === "pnl") {
      return pnlTrades.flatMap((trade) => {
        const date = (isPnlTradeOpen(trade) ? trade.date : trade.exitDate ?? trade.date).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
        return [
          {
            id: trade.id,
            date,
            title: trade.instrument,
            detail: isPnlTradeOpen(trade) ? "Open" : trade.category === "options" ? "Options" : "Equity",
            pnl: isPnlTradeOpen(trade) ? 0 : trade.pnl,
            trade: undefined as MobileTrade | undefined,
            pnlEntry: trade as PnlEntry | undefined,
          },
        ];
      });
    }
    if (view !== "stocks" && view !== "options") return [];
    return trades.flatMap((trade) => {
      const date = realizedDate(trade);
      if (trade.status === "Active" || !date || !matchesInstrument(view, trade.assetClass)) return [];
      return [
        {
          id: trade.id,
          date,
          title: trade.ticker,
          detail: `${trade.direction} · ${trade.assetClass}`,
          pnl: trade.pnl,
          trade,
          pnlEntry: undefined as PnlEntry | undefined,
        },
      ];
    });
  }, [pnlTrades, trades, view]);

  const byDate = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const entry of entries) map.set(entry.date, [...(map.get(entry.date) ?? []), entry]);
    return map;
  }, [entries]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const weeks = useMemo(() => {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);
    const rows: Date[][] = [];
    for (let week = 0; week < 6; week += 1) {
      const days = Array.from({ length: 7 }, (_, day) => {
        const date = new Date(start);
        date.setDate(start.getDate() + week * 7 + day);
        return date;
      });
      if (days.some((date) => date.getMonth() === month)) rows.push(days);
    }
    return rows;
  }, [month, year]);

  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEntries = entries.filter((entry) => entry.date.startsWith(monthKey));
  const monthPnl = monthEntries.reduce((sum, entry) => sum + entry.pnl, 0);
  const activeDays = new Set(monthEntries.map((entry) => entry.date)).size;
  const selectedEntries = selected ? byDate.get(selected) ?? [] : [];
  const entryPager = usePagination(selectedEntries, 5, `${view}|${selected}`);
  const label = showingPnl ? "P/L" : view === "options" ? "Options" : "Stocks";

  return (
    <TabScreen
      title="Calendar"
      subtitle={`${MONTHS[month]} · ${monthEntries.length} ${showingPnl ? "P/L" : `closed ${label.toLowerCase()}`} trade${monthEntries.length === 1 ? "" : "s"}`}
      instrument="pnl"
      desk={view}
      onDesk={setView}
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

      <View style={styles.monthRow}>
        <Pressable accessibilityLabel="Previous month" onPress={() => setCursor(new Date(year, month - 1, 1))} hitSlop={8}>
          <ChevronLeft color={colors.foreground} size={20} />
        </Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={[styles.month, { color: colors.foreground }]}>{MONTHS[month]} {year}</Text>
          <Text style={{ color: monthPnl >= 0 ? colors.profit : colors.loss, fontVariant: ["tabular-nums"], marginTop: 2 }}>
            {formatInr(monthPnl)} · {activeDays} day{activeDays === 1 ? "" : "s"}
          </Text>
        </View>
        <Pressable accessibilityLabel="Next month" onPress={() => setCursor(new Date(year, month + 1, 1))} hitSlop={8}>
          <ChevronRight color={colors.foreground} size={20} />
        </Pressable>
      </View>

      <View style={[{ borderRadius: radii.md, backgroundColor: colors.surface }, cardLift(isDark)]}>
      <View style={[styles.grid, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.weekdays}>
          {WEEKDAYS.map((day) => (
            <Text key={day} style={[styles.weekday, { color: colors.muted }]}>{day}</Text>
          ))}
        </View>
        {weeks.map((week) => (
          <View key={ymdFromDate(week[0])} style={styles.week}>
            {week.map((date) => {
              const key = ymdFromDate(date);
              const inMonth = date.getMonth() === month;
              const dayEntries = byDate.get(key) ?? [];
              const pnl = dayEntries.reduce((sum, entry) => sum + entry.pnl, 0);
              const active = selected === key;
              const isToday = key === ymdFromDate(new Date());
              return (
                <Pressable
                  key={key}
                  onPress={() => setSelected(active ? null : key)}
                  style={[
                    styles.day,
                    {
                      borderColor: active ? colors.primary : "transparent",
                      opacity: inMonth ? 1 : 0.35,
                    },
                  ]}
                >
                  <View style={[styles.todayMark, isToday && { backgroundColor: colors.glow }]}>
                    <Text style={{ color: isToday ? colors.primary : colors.foreground, fontSize: 12, fontWeight: isToday ? "700" : "500" }}>
                      {date.getDate()}
                    </Text>
                  </View>
                  {dayEntries.length ? (
                    <View
                      style={[
                        styles.pnlChip,
                        { backgroundColor: pnl >= 0 ? "rgba(0,156,106,0.16)" : "rgba(214,59,67,0.14)" },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.pnlText, { color: pnl >= 0 ? colors.profit : colors.loss }]}
                      >
                        {shortInr(pnl)}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.pnlChip} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      </View>

      {selected ? (
        <View style={[{ borderRadius: radii.md, backgroundColor: colors.surface }, cardLift(isDark)]}>
        <View style={[styles.detail, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.detailTitle, { color: colors.muted }]}>{selected}</Text>
          {selectedEntries.length ? (
            entryPager.visible.map((entry, index) => (
              <View
                key={entry.id}
                style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, fontWeight: "600", letterSpacing: 0.4 }}>{entry.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{entry.detail}</Text>
                </View>
                <Text style={{ color: entry.pnl >= 0 ? colors.profit : colors.loss, fontVariant: ["tabular-nums"] }}>
                  {formatInr(entry.pnl)}
                </Text>
                {entry.trade ? (
                  <JournalActions menu trade={entry.trade} onEdit={setEditing} onChanged={() => void load()} />
                ) : entry.pnlEntry ? (
                  <PnlTradeActions trade={entry.pnlEntry} onEdit={setEditingPnl} onChanged={() => void load()} />
                ) : null}
              </View>
            ))
          ) : (
            <Text style={{ color: colors.muted, padding: spacing.md }}>
              {showingPnl ? "No P/L trades this day." : "No closed trades this day."}
            </Text>
          )}
          <Pager {...entryPager} style={styles.pager} />
        </View>
        </View>
      ) : null}
      <JournalTradeSheet
        visible={editing != null}
        trade={editing}
        assetClass={mode === "options" ? "Options" : "Equities"}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          await load();
        }}
      />
      <AddTradeSheet
        visible={editingPnl != null}
        trade={editingPnl}
        category={editingPnl?.category ?? "equity"}
        onClose={() => setEditingPnl(null)}
        onSaved={async () => {
          setEditingPnl(null);
          await load();
        }}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  month: {
    fontSize: 16,
    fontWeight: "500",
    letterSpacing: 0.2,
  },
  grid: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    overflow: "hidden",
    padding: 6,
    gap: 2,
  },
  weekdays: {
    flexDirection: "row",
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    paddingVertical: 6,
  },
  week: {
    flexDirection: "row",
    gap: 2,
  },
  day: {
    flex: 1,
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 3,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "space-between",
  },
  pnlChip: {
    minHeight: 16,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  pnlText: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  todayMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  detail: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  pager: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  detailTitle: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
});
