import { useCallback, useMemo, useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { Activity, BarChart2, Percent, Target, TrendingDown, TrendingUp } from "lucide-react-native";
import { TabScreen } from "@/components/screens/TabScreen";
import { Pager, usePagination } from "@/components/ui/pagination";
import { useTheme } from "@/lib/theme-context";
import { cardLift, radii, spacing } from "@/lib/theme";
import {
  cachedAccountData,
  formatDay,
  formatInr,
  loadAccountData,
  trackerTradesInYear,
  trackerYear,
  type MobileTrade,
  type PnlEntry,
} from "@/lib/account-data";
import { matchesInstrument, useInstrumentMode, type SwitchValue } from "@/lib/instrument-mode";

function compactInr(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(abs >= 1e8 ? 0 : 1)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(abs >= 1e6 ? 0 : 1)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}K`;
  return `${sign}₹${Math.round(abs)}`;
}
import { useAccountLive } from "@/lib/use-account-live";
import { JournalActions } from "@/components/journal/JournalActions";
import { JournalTradeSheet } from "@/components/journal/JournalTradeSheet";
import { PnlTradeActions } from "@/components/pnl/PnlTradeActions";
import { AddTradeSheet } from "@/app/(tabs)/pnl";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ymd(value: string) {
  return /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] ?? "";
}

function lastMonthKeys(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

export default function DashboardScreen() {
  const { colors, isDark } = useTheme();
  const { mode, setMode } = useInstrumentMode();
  const [desk, setDesk] = useState<SwitchValue>("pnl");
  const [trades, setTrades] = useState<MobileTrade[]>(() => cachedAccountData()?.trades ?? []);
  const [pnl, setPnl] = useState<PnlEntry[]>(() => cachedAccountData()?.pnl ?? []);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<MobileTrade | null>(null);
  const [editingPnl, setEditingPnl] = useState<PnlEntry | null>(null);

  const load = useCallback(async () => {
    const cached = cachedAccountData();
    if (cached) {
      setTrades(cached.trades);
      setPnl(cached.pnl);
    }
    const result = await loadAccountData();
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    setTrades(result.trades);
    setPnl(result.pnl);
  }, []);

  useAccountLive(setTrades, setPnl);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const showingPnl = desk === "pnl";
  const visibleTrades = trades.filter((trade) =>
    desk === "stocks" || desk === "options" ? matchesInstrument(desk, trade.assetClass) : false
  );
  const year = trackerYear(pnl);
  const yearPnl = trackerTradesInYear(pnl, year);
  const closed = visibleTrades.filter((trade) => trade.status === "Closed");
  const journalPnl = closed.reduce((sum, trade) => sum + trade.pnl, 0);
  const trackerTotal = yearPnl.reduce((sum, trade) => sum + trade.pnl, 0);
  const hero = showingPnl ? trackerTotal : journalPnl;
  const wins = showingPnl ? yearPnl.filter((trade) => trade.pnl > 0).length : closed.filter((trade) => trade.pnl > 0).length;
  const counted = showingPnl ? yearPnl.filter((trade) => trade.pnl !== 0) : closed;
  const accuracy = counted.length ? Math.round((wins / counted.length) * 100) : 0;
  const openTrades = visibleTrades.length - closed.length;
  const optionsPnl = yearPnl.filter((trade) => trade.category === "options").reduce((sum, trade) => sum + trade.pnl, 0);
  const equityPnl = yearPnl.filter((trade) => trade.category === "equity").reduce((sum, trade) => sum + trade.pnl, 0);
  const avgTrade = yearPnl.length ? trackerTotal / yearPnl.length : null;
  const journalWinRate = closed.length ? Math.round((closed.filter((trade) => trade.pnl > 0).length / closed.length) * 100) : null;
  const deskLabel = showingPnl ? "P/L" : desk === "options" ? "Options" : "Stocks";
  const win = hero >= 0;

  const spark = useMemo(() => {
    const keys = lastMonthKeys(6);
    const sums = new Map(keys.map((key) => [key, 0]));
    if (showingPnl) {
      for (const trade of pnl) {
        const key = trade.date.slice(0, 7);
        if (sums.has(key)) sums.set(key, (sums.get(key) ?? 0) + trade.pnl);
      }
    } else {
      for (const trade of closed) {
        const key = (ymd(trade.exitDate) || ymd(trade.entryDate)).slice(0, 7);
        if (sums.has(key)) sums.set(key, (sums.get(key) ?? 0) + trade.pnl);
      }
    }
    const all = keys.map((key) => ({
      key,
      label: MONTHS_SHORT[Number(key.slice(5, 7)) - 1],
      value: sums.get(key) ?? 0,
    }));
    const firstActive = all.findIndex((item) => item.value !== 0);
    return firstActive === -1 ? all.slice(-1) : all.slice(firstActive);
  }, [closed, pnl, showingPnl]);

  const sparkMax = Math.max(1, ...spark.map((item) => Math.abs(item.value)));
  const recentJournal = usePagination(visibleTrades, 5, desk);
  const recentTracker = usePagination(yearPnl, 5, `${year}|pnl`);
  const subtitle = showingPnl
    ? `${year} · ${yearPnl.length} tracker trade${yearPnl.length === 1 ? "" : "s"}`
    : `${deskLabel} · ${visibleTrades.length} journal trade${visibleTrades.length === 1 ? "" : "s"}`;

  return (
    <TabScreen
      title="Overview"
      subtitle={subtitle}
      instrument="pnl"
      desk={desk}
      onDesk={(next) => {
        if (next === "summary") return;
        setDesk(next);
        if (next === "stocks" || next === "options") setMode(next);
      }}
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

      <LinearGradient
        colors={
          isDark
            ? win
              ? ["#1a2a24", "#1b2128"]
              : ["#2a1c1e", "#1b2128"]
            : win
              ? ["#e8f7f0", "#ffffff"]
              : ["#fdeeee", "#ffffff"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, cardLift(isDark), { borderColor: win ? colors.primary : colors.border }]}
      >
        <View style={[styles.heroAccent, { backgroundColor: win ? colors.primary : colors.loss }]} />
        <View style={styles.heroBody}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>{showingPnl ? "Tracker" : "Journal"}</Text>
          <Text style={[styles.heroLabel, { color: colors.muted }]}>Net P&L</Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
            style={[styles.heroValue, { color: win ? colors.profit : colors.loss }]}
          >
            {formatInr(hero)}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            {showingPnl ? `${yearPnl.length} logged trades in ${year}` : `Closed ${deskLabel.toLowerCase()} trades`}
          </Text>

          <View style={styles.spark}>
            {spark.map((item) => {
              const height = Math.max(4, Math.round((Math.abs(item.value) / sparkMax) * 42));
              return (
                <View key={item.key} style={styles.sparkCol}>
                  {item.value !== 0 ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.sparkValue, { color: item.value >= 0 ? colors.profit : colors.loss }]}
                    >
                      {compactInr(item.value)}
                    </Text>
                  ) : null}
                  <View
                    style={[
                      styles.sparkBar,
                      {
                        height,
                        backgroundColor: item.value >= 0 ? colors.primary : colors.loss,
                        opacity: item.value === 0 ? 0.28 : 0.95,
                      },
                    ]}
                  />
                  <Text style={[styles.sparkLabel, { color: colors.muted }]}>{item.label}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </LinearGradient>

      <View style={styles.metrics}>
        <Metric
          icon={Target}
          label="Accuracy"
          value={counted.length ? `${accuracy}%` : "–"}
          tone={counted.length ? accuracy - 50 : undefined}
        />
        <Metric
          icon={showingPnl ? Activity : TrendingUp}
          label={showingPnl ? "Trades" : "Closed"}
          value={String(showingPnl ? yearPnl.length : closed.length)}
        />
        <Metric
          icon={showingPnl ? TrendingUp : Activity}
          label={showingPnl ? "Options" : "Open"}
          value={showingPnl ? compactInr(optionsPnl) : String(openTrades)}
          tone={showingPnl ? optionsPnl : undefined}
        />
        <Metric
          icon={TrendingDown}
          label={showingPnl ? "Equity" : "Tracker"}
          value={showingPnl ? compactInr(equityPnl) : compactInr(trackerTotal)}
          tone={showingPnl ? equityPnl : trackerTotal}
        />
        <Metric
          icon={showingPnl ? BarChart2 : Percent}
          label={showingPnl ? "Avg trade" : "Win rate"}
          value={
            showingPnl
              ? avgTrade == null
                ? "–"
                : compactInr(avgTrade)
              : journalWinRate == null
                ? "–"
                : `${journalWinRate}%`
          }
          tone={showingPnl ? avgTrade ?? undefined : journalWinRate == null ? undefined : journalWinRate - 50}
        />
      </View>

      <View style={[styles.card, cardLift(isDark), { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.listHead}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              {showingPnl ? "Tracker trades" : "Recent trades"}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {showingPnl ? `${yearPnl.length} in ${year}` : `${visibleTrades.length} ${deskLabel.toLowerCase()}`}
            </Text>
          </View>
        </View>

        {showingPnl
          ? recentTracker.visible.map((trade, index) => (
              <PnlRow key={trade.id} trade={trade} divider={index > 0} onEdit={setEditingPnl} onChanged={() => void load()} />
            ))
          : recentJournal.visible.map((trade, index) => (
              <TradeRow key={trade.id} trade={trade} divider={index > 0} onEdit={setEditing} onChanged={() => void load()} />
            ))}

        {(showingPnl ? yearPnl.length : visibleTrades.length) === 0 && !error ? (
          <Text style={{ color: colors.muted, paddingVertical: spacing.sm }}>
            {showingPnl ? "No P/L tracker trades yet." : "No journal trades yet."}
          </Text>
        ) : null}
        <Pager {...(showingPnl ? recentTracker : recentJournal)} />
      </View>

      <JournalTradeSheet
        visible={editing != null}
        trade={editing}
        assetClass={desk === "options" ? "Options" : "Equities"}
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

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Target;
  label: string;
  value: string;
  tone?: number;
}) {
  const { colors, isDark } = useTheme();
  const color = tone == null ? colors.foreground : tone >= 0 ? colors.profit : colors.loss;
  return (
    <View style={[styles.metric, cardLift(isDark), { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.metricIcon, { backgroundColor: colors.glow }]}>
        <Icon color={colors.primary} size={14} strokeWidth={2} />
      </View>
      <Text style={[styles.metricLabel, { color: colors.muted }]}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.metricValue, { color }]}>
        {value}
      </Text>
    </View>
  );
}

function TradeRow({
  trade,
  divider,
  onEdit,
  onChanged,
}: {
  trade: MobileTrade;
  divider?: boolean;
  onEdit: (trade: MobileTrade) => void;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={[styles.rowAccent, { backgroundColor: trade.pnl >= 0 ? colors.primary : colors.loss }]} />
      <View style={styles.tradeBody}>
        <View style={styles.tradeLine}>
          <Text numberOfLines={1} style={[styles.ticker, { color: colors.foreground }]}>
            {trade.ticker}
          </Text>
          <Text numberOfLines={1} style={[styles.amount, { color: trade.pnl >= 0 ? colors.profit : colors.loss }]}>
            {formatInr(trade.pnl)}
          </Text>
        </View>
        <View style={styles.tradeLine}>
          <View style={styles.meta}>
            <View style={[styles.tag, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Text style={[styles.tagText, { color: colors.muted }]}>{trade.assetClass === "Options" ? "OPT" : "EQ"}</Text>
            </View>
            <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12, flexShrink: 1 }}>
              {formatDay(trade.entryDate)} · {trade.direction} · {trade.status}
            </Text>
          </View>
          <JournalActions menu trade={trade} onEdit={onEdit} onChanged={onChanged} />
        </View>
      </View>
    </View>
  );
}

function PnlRow({
  trade,
  divider,
  onEdit,
  onChanged,
}: {
  trade: PnlEntry;
  divider?: boolean;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={[styles.rowAccent, { backgroundColor: trade.pnl >= 0 ? colors.primary : colors.loss }]} />
      <View style={styles.tradeBody}>
        <View style={styles.tradeLine}>
          <Text numberOfLines={1} style={[styles.ticker, { color: colors.foreground }]}>
            {trade.instrument}
          </Text>
          <Text numberOfLines={1} style={[styles.amount, { color: trade.pnl >= 0 ? colors.profit : colors.loss }]}>
            {formatInr(trade.pnl)}
          </Text>
        </View>
        <View style={styles.tradeLine}>
          <View style={styles.meta}>
            <View style={[styles.tag, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Text style={[styles.tagText, { color: colors.muted }]}>{trade.category === "options" ? "OPT" : "EQ"}</Text>
            </View>
            <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12, flexShrink: 1 }}>
              {formatDay(trade.date)}
              {trade.note ? ` · ${trade.note}` : ""}
            </Text>
          </View>
          <PnlTradeActions trade={trade} onEdit={onEdit} onChanged={onChanged} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: "hidden",
    flexDirection: "row",
  },
  heroAccent: { width: 4 },
  heroBody: { flex: 1, padding: spacing.lg, gap: 6 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  heroLabel: { fontSize: 13, fontWeight: "500" },
  heroValue: { fontSize: 36, fontWeight: "600", letterSpacing: -1, fontVariant: ["tabular-nums"] },
  spark: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 14, height: 62 },
  sparkCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 },
  sparkBar: { width: "70%", borderRadius: 4 },
  sparkLabel: { fontSize: 10, fontWeight: "600" },
  sparkValue: { fontSize: 10, fontWeight: "800", marginBottom: 4, fontVariant: ["tabular-nums"] },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "flex-start" },
  metric: {
    width: "31.2%",
    flexGrow: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    gap: 8,
    minHeight: 92,
  },
  metricIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  metricLabel: { fontSize: 11, fontWeight: "600", letterSpacing: 0.6, textTransform: "uppercase" },
  metricValue: { fontSize: 18, fontWeight: "700", fontVariant: ["tabular-nums"] },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
  },
  listHead: { flexDirection: "row", alignItems: "center", paddingBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },
  row: { flexDirection: "row", paddingVertical: 12, gap: 10 },
  rowAccent: { width: 3, borderRadius: 2 },
  tradeBody: { flex: 1, gap: 6 },
  tradeLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  ticker: { flex: 1, fontSize: 15, fontWeight: "600" },
  amount: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  meta: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 },
  tag: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { fontSize: 9, fontWeight: "700", letterSpacing: 0.6 },
});
