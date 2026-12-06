import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";
import { KeyboardSheet } from "@/components/ui/keyboard-sheet";
import { DateField } from "@/components/ui/date-field";
import { Activity, CalendarRange, ChevronDown, ListOrdered, Target, TrendingDown, TrendingUp } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { PnlTradeActions } from "@/components/pnl/PnlTradeActions";
import { TabScreen } from "@/components/screens/TabScreen";
import { Pager, usePagination } from "@/components/ui/pagination";
import { SegmentedControl } from "@/components/ui/segmented";
import { Button, Input } from "@/components/ui/primitives";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { cardFrame, radii, spacing, type ThemeColors } from "@/lib/theme";
import {
  addPnlTrade,
  cachedAccountData,
  deletePnlTrade,
  formatInr,
  loadAccountData,
  updatePnlTrade,
  type PnlEntry,
} from "@/lib/account-data";
import {
  buildEquityReturnLedger,
  equityScopedPeriodReturnPct,
  formatDayPnlShare,
  formatSignedPercent,
  sumCapitalDeployed,
  tradeResultLabel,
  tradeReturnDisplay,
} from "@/lib/equity-book";
import { useAccountLive } from "@/lib/use-account-live";

type Period = "year" | "month" | "week";
type Category = "all" | "options" | "equity";
type TradeOutcome = "all" | "win" | "loss";

const PERIODS: Period[] = ["year", "month", "week"];

const PAGE_SIZE = 5;
const TRADES_TABLE_PAGE_SIZE = 10;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseYmd(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function toYmd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(value: string, days: number) {
  const date = parseYmd(value);
  date.setDate(date.getDate() + days);
  return toYmd(date);
}

function mondayOf(value: string) {
  const date = parseYmd(value);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toYmd(date);
}

function weekLabel(monday: string) {
  const friday = addDays(monday, 4);
  const start = shortDate(monday);
  const end = shortDate(friday);
  return start === end ? start : `${start} – ${end}`;
}

function shortDate(value: string) {
  const date = parseYmd(value);
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

function longDate(value: string) {
  const date = parseYmd(value);
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

function sumPnl(trades: PnlEntry[] | undefined, category: Category = "all") {
  return (trades ?? [])
    .filter((trade) => category === "all" || trade.category === category)
    .reduce((total, trade) => total + trade.pnl, 0);
}

function rateLabel(rate: number | null) {
  if (rate == null) return "–";
  const pct = rate * 100;
  const rounded = Math.round(pct * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

function PeriodDetailField({
  colors,
  disabled,
  label,
  valueLabel,
  options,
  onSelect,
}: {
  colors: ThemeColors;
  disabled: boolean;
  label: string;
  valueLabel: string;
  options: { value: string; label: string }[];
  onSelect: (value: string) => void;
}) {
  function open() {
    if (disabled || options.length === 0) return;
    Alert.alert(
      label,
      undefined,
      [
        ...options.map((option) => ({
          text: option.label,
          onPress: () => onSelect(option.value),
        })),
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true }
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={open}
      style={[
        styles.periodDetailField,
        { borderColor: colors.border, backgroundColor: colors.surface, opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <Text
        style={{ color: disabled ? colors.muted : colors.foreground, fontSize: 13, fontWeight: "600", flex: 1 }}
        numberOfLines={1}
      >
        {disabled ? "—" : valueLabel}
      </Text>
      <ChevronDown color={colors.muted} size={16} />
    </Pressable>
  );
}

function compactInr(value: number) {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 100000) return `${sign}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 10000) return `${sign}${Math.round(abs / 1000)}k`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return formatInr(value);
}

export default function PnlScreen() {
  const { colors, isDark } = useTheme();
  const panel = useMemo(() => cardFrame(colors, isDark), [colors, isDark]);
  const { user } = useAuth();
  const { width: windowWidth } = useWindowDimensions();
  const [pnlDesk, setPnlDesk] = useState<Category>("all");
  const [trades, setTrades] = useState<PnlEntry[]>(() => cachedAccountData()?.pnl ?? []);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>("year");
  const periodRef = useRef<Period>(period);
  const stepPeriod = useCallback((direction: -1 | 1) => {
    const index = PERIODS.indexOf(periodRef.current);
    const next = PERIODS[index + direction];
    if (next) setPeriod(next);
  }, []);
  const periodSwipeGesture = useCallback(
    () =>
      Gesture.Pan()
        .activeOffsetX([-24, 24])
        .failOffsetY([-16, 16])
        .onEnd((event) => {
          if (Math.abs(event.translationX) < 56) return;
          const direction = (event.translationX < 0 ? -1 : 1) as -1 | 1;
          runOnJS(stepPeriod)(direction);
        }),
    [stepPeriod]
  );
  const periodTabGesture = useMemo(() => periodSwipeGesture(), [periodSwipeGesture]);
  const periodBodyGesture = useMemo(() => periodSwipeGesture(), [periodSwipeGesture]);
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [tradeOutcome, setTradeOutcome] = useState<TradeOutcome>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<PnlEntry | null>(null);
  const [selectedBucket, setSelectedBucket] = useState<string | null>(null);

  const load = useCallback(async () => {
    const cached = cachedAccountData();
    if (cached) setTrades(cached.pnl);
    const result = await loadAccountData();
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    setTrades(result.pnl);
  }, []);

  useAccountLive(undefined, setTrades);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const deskTrades = useMemo(
    () => (pnlDesk === "all" ? trades : trades.filter((trade) => trade.category === pnlDesk)),
    [pnlDesk, trades]
  );

  const year = useMemo(() => {
    const years = deskTrades.map((trade) => Number(trade.date.slice(0, 4))).filter((value) => value > 2000);
    const current = new Date().getFullYear();
    if (years.includes(current)) return current;
    return years.sort((left, right) => right - left)[0] ?? current;
  }, [deskTrades]);

  const yearTrades = useMemo(
    () => deskTrades.filter((trade) => trade.date.startsWith(`${year}-`)),
    [deskTrades, year]
  );

  const weeks = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const trade of yearTrades) {
      const monday = mondayOf(trade.date);
      const dates = groups.get(monday) ?? [];
      if (!dates.includes(trade.date)) dates.push(trade.date);
      groups.set(monday, dates);
    }
    return [...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([monday, dates]) => {
        const sorted = [...dates].sort();
        return {
          monday,
          dates: sorted,
          label: weekLabel(monday),
        };
      });
  }, [yearTrades]);

  const selectedWeek = weeks.find((week) => week.monday === weekStart) ?? weeks[weeks.length - 1];
  const monthSelectOptions = useMemo(() => {
    const withTrades = MONTHS.map((name, index) => {
      const monthNumber = index + 1;
      return { value: String(monthNumber), label: name };
    }).filter((option) =>
      yearTrades.some((trade) => Number(trade.date.slice(5, 7)) === Number(option.value))
    );
    return withTrades.length > 0
      ? withTrades
      : [{ value: String(month), label: MONTHS[month - 1]! }];
  }, [yearTrades, month]);

  const weekSelectOptions = useMemo(() => {
    const withTrades = weeks.filter((week) =>
      yearTrades.some((trade) => week.dates.includes(trade.date))
    );
    return (withTrades.length ? withTrades : weeks).map((week) => ({
      value: week.monday,
      label: week.label,
    }));
  }, [weeks, yearTrades]);

  useEffect(() => {
    if (period !== "month") return;
    const available = monthSelectOptions.map((option) => Number(option.value));
    if (available.length && !available.includes(month)) {
      setMonth(available[available.length - 1]!);
    }
  }, [period, pnlDesk, monthSelectOptions, month]);

  useEffect(() => {
    if (period !== "week" || weekSelectOptions.length === 0) return;
    if (!weekSelectOptions.some((option) => option.value === weekStart)) {
      setWeekStart(weekSelectOptions[weekSelectOptions.length - 1]!.value);
    }
  }, [period, pnlDesk, weekSelectOptions, weekStart]);

  const periodDetailLabel =
    period === "week"
      ? (weekSelectOptions.find((option) => option.value === selectedWeek?.monday)?.label ?? "—")
      : (monthSelectOptions.find((option) => Number(option.value) === month)?.label ?? MONTHS[month - 1]!);

  const scopedTrades = yearTrades.filter((trade) => {
    if (period === "month") return Number(trade.date.slice(5, 7)) === month;
    if (period === "week") return selectedWeek?.dates.includes(trade.date) ?? false;
    return true;
  });

  const activeDays = useMemo(() => {
    const grouped = new Map<string, PnlEntry[]>();
    for (const trade of scopedTrades) {
      grouped.set(trade.date, [...(grouped.get(trade.date) ?? []), trade]);
    }
    return [...grouped.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, entries]) => ({ date, entries, total: sumPnl(entries) }));
  }, [scopedTrades]);

  const total = sumPnl(scopedTrades);
  const options = sumPnl(scopedTrades, "options");
  const equity = sumPnl(scopedTrades, "equity");
  const scopedEquityTrades = useMemo(
    () => scopedTrades.filter((trade) => trade.category === "equity"),
    [scopedTrades]
  );
  const equityLedger = useMemo(() => buildEquityReturnLedger(trades), [trades]);
  const equityPeriodReturnPct = equityScopedPeriodReturnPct(trades, scopedEquityTrades);
  const equityPeriodLabel =
    period === "year" ? "year" : period === "month" ? "month" : "week";
  const showEquityBookReturns = pnlDesk !== "options" && scopedEquityTrades.length > 0;
  const deskLabel =
    pnlDesk === "all" ? "all trades" : pnlDesk === "equity" ? "equity only" : "options only";
  const wins = activeDays.filter((day) => day.total >= 0).length;
  const winRate = activeDays.length ? wins / activeDays.length : null;
  const best = activeDays.length
    ? activeDays.reduce((left, right) => (right.total > left.total ? right : left))
    : null;
  const worst = activeDays.length
    ? activeDays.reduce((left, right) => (right.total < left.total ? right : left))
    : null;
  const average = activeDays.length ? total / activeDays.length : null;
  const closedTrades = scopedTrades.filter((trade) => trade.pnl !== 0);
  const accurateTrades = closedTrades.filter((trade) => trade.pnl > 0).length;
  const accuracy = closedTrades.length ? accurateTrades / closedTrades.length : null;

  const buckets = useMemo(() => {
    if (period === "week") {
      return (selectedWeek?.dates ?? []).map((date) =>
        bucketFor(date, longDate(date), DAYS[parseYmd(date).getDay()], scopedTrades.filter((trade) => trade.date === date))
      );
    }
    if (period === "month") {
      return weeks
        .filter((week) => week.dates.some((date) => Number(date.slice(5, 7)) === month))
        .map((week) =>
          bucketFor(
            week.monday,
            week.label,
            shortDate(week.monday),
            scopedTrades.filter((trade) => week.dates.includes(trade.date))
          )
        );
    }
    return MONTHS.map((name, index) =>
      bucketFor(
        String(index + 1),
        name,
        MONTHS_SHORT[index],
        yearTrades.filter((trade) => Number(trade.date.slice(5, 7)) === index + 1)
      )
    );
  }, [month, period, scopedTrades, selectedWeek, weeks, yearTrades]);

  const filledBuckets = buckets.filter((item) => item.count > 0);
  const openBucket = filledBuckets.find((item) => item.key === selectedBucket) ?? null;

  useEffect(() => {
    setSelectedBucket(null);
  }, [period, pnlDesk, month, weekStart]);
  const maxAbs = Math.max(1, ...filledBuckets.map((item) => Math.abs(item.total)));
  const scopeKey = `${period}|${pnlDesk}|${month}|${weekStart}|${year}`;
  const bucketTrades = useMemo(
    () =>
      [...(openBucket?.trades ?? [])].sort(
        (left, right) => right.date.localeCompare(left.date) || right.pnl - left.pnl
      ),
    [openBucket]
  );
  const bucketPager = usePagination(bucketTrades, PAGE_SIZE, `${scopeKey}|${openBucket?.key}`);
  const tablePager = usePagination(filledBuckets, 6, scopeKey);
  const recentDays = useMemo(() => [...activeDays].reverse(), [activeDays]);
  const dayPager = usePagination(recentDays, 3, scopeKey);

  periodRef.current = period;

  const periodLabel =
    period === "month" ? `${MONTHS[month - 1]} ${year}` : period === "week" && selectedWeek ? selectedWeek.label : String(year);
  const tableTitle = period === "week" ? "Day By Day" : period === "month" ? "Week By Week" : "Month By Month";
  const totalLabel = period === "week" ? "Week" : period === "month" ? "Month" : "Year";

  return (
    <TabScreen
      title="P/L Tracker"
      subtitle={`${periodLabel} · ${scopedTrades.length} trade${scopedTrades.length === 1 ? "" : "s"}`}
      instrument={false}
      onAdd={() => setAdding(true)}
      controls={
        <View style={styles.pnlControlsStack}>
          <SegmentedControl
            variant="solid"
            value={pnlDesk}
            onChange={setPnlDesk}
            items={[
              { id: "all", label: "All" },
              { id: "equity", label: "Equity" },
              { id: "options", label: "Options" },
            ]}
          />
          <GestureDetector gesture={periodTabGesture}>
            <View>
              <SegmentedControl
                variant="underline"
                value={period}
                onChange={setPeriod}
                items={[
                  { id: "year", label: "Year" },
                  { id: "month", label: "Month" },
                  { id: "week", label: "Week" },
                ]}
              />
            </View>
          </GestureDetector>
          <PeriodDetailField
            colors={colors}
            disabled={period === "year"}
            label={period === "week" ? "Week" : "Month"}
            valueLabel={periodDetailLabel}
            options={period === "week" ? weekSelectOptions : monthSelectOptions}
            onSelect={(value) => {
              if (period === "week") setWeekStart(value);
              else setMonth(Number(value));
            }}
          />
        </View>
      }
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
      <GestureDetector gesture={periodBodyGesture}>
      <View style={styles.swipeArea}>
      {error ? <Text style={{ color: colors.loss }}>{error}</Text> : null}

      <LinearGradient
        colors={
          isDark
            ? total >= 0
              ? ["#1a2a24", "#1b2128"]
              : ["#2a1c1e", "#1b2128"]
            : total >= 0
              ? ["#e8f7f0", "#ffffff"]
              : ["#fdeeee", "#ffffff"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.hero,
          panel,
          { borderColor: total >= 0 ? colors.primary : panel.borderBottomColor },
        ]}
      >
        <View style={[styles.heroAccent, { backgroundColor: total >= 0 ? colors.primary : colors.loss }]} />
        <View style={styles.heroBody}>
          <View style={styles.heroHeadRow}>
            <Text style={[styles.heroEyebrow, { color: colors.primary }]}>{periodLabel}</Text>
            <Text style={[styles.heroHeadDot, { color: colors.muted }]}>·</Text>
            <Text style={[styles.heroHeadTitle, { color: colors.muted }]}>Net P&L</Text>
          </View>
          <View style={styles.heroValueRow}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={[styles.heroValue, { color: total >= 0 ? colors.profit : colors.loss }]}
            >
              {formatInr(total)}
            </Text>
            <View style={styles.heroStats}>
              <HeroStat colors={colors} label="WR" value={rateLabel(winRate)} />
              <HeroStat colors={colors} label="Trades" value={String(scopedTrades.length)} />
              <HeroStat colors={colors} label="Avg/d" value={average == null ? "–" : compactInr(average)} />
            </View>
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }} numberOfLines={2}>
            {scopedTrades.length} trade{scopedTrades.length === 1 ? "" : "s"} logged
            {showEquityBookReturns && equityPeriodReturnPct != null
              ? ` · ${formatSignedPercent(equityPeriodReturnPct)} equity this ${equityPeriodLabel}`
              : ""}
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.kpiGrid}>
        <View style={styles.kpiRow}>
          <Kpi fill icon={TrendingUp} colors={colors} label="Best Day" value={best ? formatInr(best.total) : "–"} sub={best ? longDate(best.date) : "No trades yet"} tone={best?.total} />
          <Kpi fill icon={TrendingDown} colors={colors} label="Worst Day" value={worst ? formatInr(worst.total) : "–"} sub={worst ? longDate(worst.date) : "No trades yet"} tone={worst?.total} />
        </View>
        <View style={styles.kpiRow}>
          <Kpi
            fill
            icon={Target}
            colors={colors}
            label="Accuracy"
            value={rateLabel(accuracy)}
            sub={closedTrades.length ? `${accurateTrades} of ${closedTrades.length} profitable` : "No trades yet"}
            tone={accuracy == null || accuracy === 0.5 ? undefined : accuracy - 0.5}
          />
          <Kpi
            fill
            icon={Activity}
            colors={colors}
            label="Avg / Day"
            value={average == null ? "–" : formatInr(average)}
            sub="Net ÷ active days"
            tone={average ?? undefined}
          />
        </View>
      </View>

      <View style={styles.periodSection}>
      <View style={[styles.card, styles.chartPanel, panel]}>
        <Text style={[styles.section, { color: colors.foreground }]}>
          {period === "week" ? "Daily" : period === "month" ? "Weekly" : "Monthly"} P&L
          <Text style={{ color: colors.muted, fontWeight: "500", fontSize: 12 }}> · {deskLabel}</Text>
        </Text>
        {filledBuckets.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View
            style={[
              styles.chart,
              {
                width: Math.max(
                  windowWidth - 96,
                  filledBuckets.length > 6 ? filledBuckets.length * 56 : windowWidth - 96
                ),
              },
            ]}
          >
            {filledBuckets.map((item) => {
              const active = openBucket?.key === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label} details`}
                  onPress={() => setSelectedBucket(active ? null : item.key)}
                  style={styles.chartCol}
                >
                  <View style={styles.chartTrack}>
                    <View
                      style={{
                        height: Math.max(8, (Math.abs(item.total) / maxAbs) * 88),
                        backgroundColor: item.total >= 0 ? colors.profit : colors.loss,
                        borderRadius: 6,
                        width: "70%",
                        opacity: active || !openBucket ? 1 : 0.35,
                      }}
                    />
                  </View>
                  <Text style={[styles.chartLabel, { color: active ? colors.foreground : colors.muted }]} numberOfLines={1}>
                    {item.short}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={{ color: item.total >= 0 ? colors.profit : colors.loss, fontSize: 11, fontWeight: "800" }}
                  >
                    {filledBuckets.length > 6 ? compactInr(item.total) : formatInr(item.total)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          </ScrollView>
        ) : (
          <Text style={{ color: colors.muted }}>No trades in this period yet.</Text>
        )}
        {openBucket ? (
          <View style={[styles.bucketDetail, { borderTopColor: colors.border }]}>
            <Text style={{ color: colors.foreground, fontWeight: "600" }}>{openBucket.label}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {openBucket.count} trade{openBucket.count === 1 ? "" : "s"}
              {pnlDesk === "all"
                ? ` · Options ${formatInr(openBucket.options)} · Equity ${formatInr(openBucket.equity)}`
                : ""}
            </Text>
            <View>
              {bucketPager.visible.map((trade, index) => (
                <CompactTradeRow
                  key={trade.id}
                  trade={trade}
                  divider={index > 0}
                  equityLedger={equityLedger}
                  onEdit={setEditing}
                  onChanged={() => void load()}
                />
              ))}
            </View>
            <Pager {...bucketPager} />
          </View>
        ) : null}
      </View>

      <View style={[styles.card, styles.listCard, styles.periodPanel, panel]}>
        <View style={styles.listHead}>
          <View style={[styles.listIcon, { backgroundColor: colors.glow }]}>
            <CalendarRange color={colors.primary} size={16} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.listTitle, { color: colors.foreground }]}>{tableTitle}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {filledBuckets.length} active {period === "week" ? "day" : period === "month" ? "week" : "month"}
              {filledBuckets.length === 1 ? "" : "s"} · {periodLabel}
            </Text>
          </View>
        </View>

        {filledBuckets.length ? (
          <View>
            {tablePager.visible.map((item, index) => {
              const optionShare = Math.abs(item.options) / (Math.abs(item.options) + Math.abs(item.equity) || 1);
              return (
                <View
                  key={item.key}
                  style={[styles.periodRow, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}
                >
                  <View style={styles.listLine}>
                    <Text style={[styles.listName, { color: colors.foreground }]} numberOfLines={1}>{item.label}</Text>
                    <Text style={[styles.listAmount, { color: item.total >= 0 ? colors.profit : colors.loss }]}>{formatInr(item.total)}</Text>
                  </View>
                  {pnlDesk === "all" ? (
                    <View style={[styles.splitBar, { backgroundColor: colors.background }]}>
                      <View style={{ flex: optionShare, backgroundColor: colors.primary, opacity: 0.9 }} />
                      <View style={{ flex: 1 - optionShare, backgroundColor: colors.muted, opacity: 0.45 }} />
                    </View>
                  ) : null}
                  {pnlDesk === "all" ? (
                    <View style={styles.listLine}>
                      <View style={styles.listMeta}>
                        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                        <Text style={styles.periodMeta}>
                          <Text style={{ color: colors.muted }}>Options </Text>
                          <Text style={{ color: item.options >= 0 ? colors.foreground : colors.loss, fontWeight: "600" }}>{formatInr(item.options)}</Text>
                        </Text>
                        <View style={[styles.legendDot, { backgroundColor: colors.muted, marginLeft: spacing.sm }]} />
                        <Text style={styles.periodMeta}>
                          <Text style={{ color: colors.muted }}>Equity </Text>
                          <Text style={{ color: item.equity >= 0 ? colors.foreground : colors.loss, fontWeight: "600" }}>{formatInr(item.equity)}</Text>
                        </Text>
                      </View>
                      <Text style={[styles.periodMeta, { color: colors.muted }]}>
                        {item.count} trade{item.count === 1 ? "" : "s"}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.periodMeta, { color: colors.muted, marginTop: 4 }]}>
                      {item.count} trade{item.count === 1 ? "" : "s"}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={{ color: colors.muted }}>No trades in this period yet.</Text>
        )}

        <Pager {...tablePager} />

        <View style={[styles.periodTotal, panel, { backgroundColor: colors.surface }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>{totalLabel} Total</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
              {scopedTrades.length} trade{scopedTrades.length === 1 ? "" : "s"}
            </Text>
          </View>
          <Text style={[styles.listTotal, { color: total >= 0 ? colors.profit : colors.loss }]}>{formatInr(total)}</Text>
        </View>
      </View>
      </View>

      <ScopedTradesTable
        colors={colors}
        year={year}
        periodLabel={periodLabel}
        trades={scopedTrades}
        allTrades={trades}
        outcome={tradeOutcome}
        onOutcome={setTradeOutcome}
        onEdit={setEditing}
        onChanged={() => void load()}
      />

      <View style={[styles.card, styles.listCard, panel]}>
        <View style={styles.listHead}>
          <View style={[styles.listIcon, { backgroundColor: colors.glow }]}>
            <ListOrdered color={colors.primary} size={16} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.listTitle, { color: colors.foreground }]}>Trades By Day</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {activeDays.length} trading day{activeDays.length === 1 ? "" : "s"} · {periodLabel}
            </Text>
          </View>
          <Text style={[styles.listTotal, { color: total >= 0 ? colors.profit : colors.loss }]}>{formatInr(total)}</Text>
        </View>

        {activeDays.length === 0 && !error ? (
          <Text style={{ color: colors.muted }}>
            {trades.length
              ? "No tracker trades in this period yet."
              : `No P/L trades on ${user?.email ?? "this account"} yet. Journal trades are on the Journal tab. Sign in with the same Google account you use on swingtradinglog.com.`}
          </Text>
        ) : null}

        {dayPager.visible.map((day) => {
          const date = parseYmd(day.date);
          const tone = day.total >= 0 ? colors.profit : colors.loss;
          const tint = day.total >= 0 ? colors.glow : isDark ? "rgba(243,99,98,0.16)" : "rgba(214,59,67,0.12)";
          const dayOptions = sumPnl(day.entries, "options");
          const dayEquity = sumPnl(day.entries, "equity");
          const dayEquityTrades = day.entries.filter((trade) => trade.category === "equity");
          const equityDayReturnPct = equityScopedPeriodReturnPct(trades, dayEquityTrades);
          const capitalInvested = sumCapitalDeployed(day.entries);
          return (
            <View
              key={day.date}
              style={[styles.dayBlock, panel, { backgroundColor: colors.surface }]}
            >
              <View style={[styles.dayAccent, { backgroundColor: tone }]} />
              <View style={styles.dayBody}>
                <View style={styles.listHead}>
                  <View style={[styles.dateBadge, { backgroundColor: tint, borderColor: "transparent" }]}>
                    <Text style={[styles.dateMonth, { color: tone }]}>{MONTHS_SHORT[date.getMonth()]}</Text>
                    <Text style={[styles.dateDay, { color: colors.foreground }]}>{date.getDate()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.listTitle, { color: colors.foreground }]}>{DAYS_LONG[date.getDay()]}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {day.entries.length} trade{day.entries.length === 1 ? "" : "s"} · {shortDate(day.date)} {date.getFullYear()}
                      {capitalInvested > 0 ? ` · Cap ${formatInr(capitalInvested)}` : ""}
                      {pnlDesk !== "options" && dayEquityTrades.length > 0 && equityDayReturnPct != null
                        ? ` · ${formatSignedPercent(equityDayReturnPct)} book`
                        : ""}
                    </Text>
                  </View>
                  <Text style={[styles.listTotal, { color: tone }]}>{formatInr(day.total)}</Text>
                </View>

                {pnlDesk === "all" && (dayOptions !== 0 || dayEquity !== 0) ? (
                  <View style={styles.daySplit}>
                    <Text style={styles.periodMeta}>
                      <Text style={{ color: colors.muted }}>Options </Text>
                      <Text style={{ color: dayOptions >= 0 ? colors.foreground : colors.loss, fontWeight: "600" }}>{formatInr(dayOptions)}</Text>
                    </Text>
                    <Text style={[styles.periodMeta, { color: colors.border }]}>·</Text>
                    <Text style={styles.periodMeta}>
                      <Text style={{ color: colors.muted }}>Equity </Text>
                      <Text style={{ color: dayEquity >= 0 ? colors.foreground : colors.loss, fontWeight: "600" }}>{formatInr(dayEquity)}</Text>
                    </Text>
                  </View>
                ) : null}

                <DayTrades
                  entries={day.entries}
                  dayTotal={day.total}
                  equityLedger={equityLedger}
                  resetKey={`${scopeKey}|${day.date}`}
                  onEdit={setEditing}
                  onChanged={() => void load()}
                />
              </View>
            </View>
          );
        })}

        <Pager {...dayPager} />
      </View>
      </View>
      </GestureDetector>
      <AddTradeSheet
        visible={adding || editing != null}
        trade={editing}
        category={editing?.category ?? (pnlDesk === "options" ? "options" : pnlDesk === "equity" ? "equity" : "options")}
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

function formatReturn(pnl: number, capital: number | null) {
  if (capital == null || capital <= 0) return "–";
  const percent = (pnl / capital) * 100;
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(1)}%`;
}

function todayYmd() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function AddTradeSheet({
  visible,
  trade,
  category: initialCategory,
  onClose,
  onSaved,
}: {
  visible: boolean;
  trade: PnlEntry | null;
  category: "options" | "equity";
  onClose: () => void;
  onSaved: (category: "options" | "equity") => Promise<void>;
}) {
  const { colors } = useTheme();
  const instrumentRef = useRef<TextInput>(null);
  const pnlRef = useRef<TextInput>(null);
  const capitalRef = useRef<TextInput>(null);
  const [category, setCategory] = useState(initialCategory);
  const [date, setDate] = useState(todayYmd);
  const [instrument, setInstrument] = useState("");
  const [pnl, setPnl] = useState("");
  const [capital, setCapital] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCategory(trade?.category ?? initialCategory);
    setDate(trade?.date ?? todayYmd());
    setInstrument(trade && trade.instrument !== "–" ? trade.instrument : "");
    setPnl(trade ? String(trade.pnl) : "");
    setCapital(trade?.capital ? String(trade.capital) : "");
    setError("");
  }, [visible, initialCategory, trade]);

  async function save() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError("Use a date like 2026-11-25");
      return;
    }
    const amount = Number(pnl.trim());
    if (pnl.trim() === "" || Number.isNaN(amount)) {
      setError("Enter a P&L amount");
      return;
    }
    let deployed: number | null = null;
    if (capital.trim() !== "") {
      const capitalAmount = Number(capital.trim());
      if (Number.isNaN(capitalAmount) || capitalAmount <= 0) {
        setError("Enter capital deployed as a positive amount");
        return;
      }
      deployed = capitalAmount;
    }
    setSaving(true);
    const payload = { date: date.trim(), category, instrument, pnl: amount, note: trade?.note ?? "", capital: deployed };
    const result = trade ? await updatePnlTrade({ ...payload, id: trade.id }) : await addPnlTrade(payload);
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    await onSaved(category);
  }

  function remove() {
    if (!trade) return;
    Alert.alert("Delete this trade?", `${trade.instrument} · ${formatInr(trade.pnl)}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          setSaving(true);
          void deletePnlTrade(trade.id).then(async (result) => {
            setSaving(false);
            if ("error" in result) {
              setError(result.error);
              return;
            }
            await onSaved(trade.category);
          });
        },
      },
    ]);
  }

  return (
    <KeyboardSheet
      visible={visible}
      onClose={onClose}
      sheetStyle={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
      contentStyle={styles.sheetContent}
    >
            <Text style={[styles.section, { color: colors.foreground, paddingRight: 44, minHeight: 32, textAlignVertical: "center" }]}>{trade ? "Edit Trade" : "Add Trade"}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Date</Text>
            <DateField value={date} onChange={setDate} />
            <View style={styles.pills}>
              {(["options", "equity"] as const).map((value) => (
                <Pressable
                  key={value}
                  onPress={() => setCategory(value)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: category === value ? colors.primary : colors.background,
                      borderColor: category === value ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: category === value ? colors.primaryForeground : colors.foreground, fontWeight: "600", letterSpacing: 0.4 }}>
                    {value === "options" ? "Options" : "Stocks"}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Instrument</Text>
            <Input
              ref={instrumentRef}
              value={instrument}
              onChangeText={setInstrument}
              placeholder="e.g. NIFTY 25600 CE"
              autoCapitalize="characters"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => pnlRef.current?.focus()}
            />
            <Text style={{ color: colors.muted, fontSize: 12 }}>P&L (₹)</Text>
            <Input
              ref={pnlRef}
              value={pnl}
              onChangeText={setPnl}
              placeholder="+ profit / − loss"
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => capitalRef.current?.focus()}
            />
            <Text style={{ color: colors.muted, fontSize: 12 }}>Capital deployed (₹)</Text>
            <Input
              ref={capitalRef}
              value={capital}
              onChangeText={setCapital}
              placeholder="Optional"
              keyboardType="numbers-and-punctuation"
              returnKeyType="done"
            />
            {error ? <Text style={{ color: colors.loss }}>{error}</Text> : null}
            <Button label={trade ? "Save" : "Add Trade"} loading={saving} onPress={() => void save()} />
            {trade ? (
              <Pressable accessibilityRole="button" onPress={remove} disabled={saving} style={styles.delete}>
                <Text style={{ color: colors.loss, fontWeight: "600", letterSpacing: 0.8 }}>Delete Trade</Text>
              </Pressable>
            ) : null}
    </KeyboardSheet>
  );
}

function bucketFor(key: string, label: string, short: string, trades: PnlEntry[] | undefined) {
  const rows = trades ?? [];
  return {
    key,
    label,
    short,
    count: rows.length,
    options: sumPnl(rows, "options"),
    equity: sumPnl(rows, "equity"),
    total: sumPnl(rows),
    trades: rows,
  };
}

function HeroStat({ colors, label, value }: { colors: ThemeColors; label: string; value: string }) {
  return (
    <View style={styles.heroStat}>
      <Text style={[styles.heroStatLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.heroStatValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

function Kpi({
  colors,
  label,
  value,
  sub,
  tone,
  extra,
  fill,
  icon: Icon,
}: {
  colors: ThemeColors;
  label: string;
  value: string;
  sub: string;
  tone?: number;
  extra?: React.ReactNode;
  fill?: boolean;
  icon?: typeof Target;
}) {
  const { colors: themeColors, isDark } = useTheme();
  const panel = cardFrame(themeColors, isDark);
  const tint = tone == null ? colors.foreground : tone >= 0 ? colors.profit : colors.loss;
  return (
    <View style={[styles.card, fill && styles.kpiFill, panel]}>
      <View style={styles.kpiHead}>
        {Icon ? (
          <View style={[styles.kpiIcon, { backgroundColor: colors.glow }]}>
            <Icon color={colors.primary} size={13} strokeWidth={2} />
          </View>
        ) : null}
        <Text style={[styles.kpiLabel, { color: colors.muted }]}>{label}</Text>
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
        style={[styles.kpiValue, { color: tint }]}
      >
        {value}
      </Text>
      <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{sub}</Text>
      {extra}
    </View>
  );
}

function CompactTradeRow({
  trade,
  divider,
  showDate = true,
  dayTotal,
  equityLedger,
  onEdit,
  onChanged,
}: {
  trade: PnlEntry;
  divider: boolean;
  showDate?: boolean;
  dayTotal?: number;
  equityLedger: Map<string, import("@/lib/equity-book").EquityTradeLedgerRow>;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
  onDelete?: (trade: PnlEntry) => void;
}) {
  const { colors } = useTheme();
  const tone = trade.pnl >= 0 ? colors.profit : colors.loss;
  const deployed = trade.capital != null && trade.capital > 0;
  const book = equityLedger.get(trade.id);
  const meta = [
    trade.category === "options" ? "Options" : "Equity",
    tradeResultLabel(trade.pnl),
    showDate ? shortDate(trade.date) : null,
    trade.category === "equity" && book
      ? `Book ${formatInr(book.equityBefore)}`
      : deployed
        ? `Cap ${formatInr(trade.capital!)}`
        : null,
    dayTotal != null && dayTotal !== 0 ? `Day ${formatDayPnlShare(trade.pnl, dayTotal)}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <View
      style={[
        styles.tradeRow,
        divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={styles.tradeMain}>
        <Text style={[styles.tradeName, { color: colors.foreground }]} numberOfLines={1}>
          {trade.instrument}
        </Text>
        <Text style={[styles.tradeMeta, { color: colors.muted }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <View style={styles.tradePnl}>
        <Text style={[styles.tradeAmount, { color: tone }]}>{formatInr(trade.pnl)}</Text>
        {trade.category === "equity" || deployed ? (
          <Text style={[styles.tradeReturn, { color: tone }]}>
            {trade.category === "equity" ? tradeReturnDisplay(trade, equityLedger) : formatReturn(trade.pnl, trade.capital)}
          </Text>
        ) : null}
      </View>
      <PnlTradeActions trade={trade} onEdit={onEdit} onChanged={onChanged} />
    </View>
  );
}

const DAY_PAGE_SIZE = 3;

function DayTrades({
  entries,
  dayTotal,
  equityLedger,
  resetKey,
  onEdit,
  onChanged,
}: {
  entries: PnlEntry[];
  dayTotal: number;
  equityLedger: Map<string, import("@/lib/equity-book").EquityTradeLedgerRow>;
  resetKey: string;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const sorted = useMemo(() => [...entries].sort((left, right) => right.pnl - left.pnl), [entries]);
  const pager = usePagination(sorted, DAY_PAGE_SIZE, resetKey);
  return (
    <View>
      {pager.visible.map((trade, index) => (
        <CompactTradeRow
          key={trade.id}
          trade={trade}
          divider={index > 0}
          showDate={false}
          dayTotal={dayTotal}
          equityLedger={equityLedger}
          onEdit={onEdit}
          onChanged={onChanged}
        />
      ))}
      <Pager {...pager} style={{ paddingTop: spacing.sm }} />
    </View>
  );
}

function tradesForFilters(trades: PnlEntry[], outcome: TradeOutcome) {
  const list = trades.filter((trade) => {
    if (outcome === "win") return trade.pnl > 0;
    if (outcome === "loss") return trade.pnl < 0;
    return true;
  });
  return list.sort((left, right) => {
    if (left.date !== right.date) return right.date.localeCompare(left.date);
    return Math.abs(right.pnl) - Math.abs(left.pnl);
  });
}

function ScopedTradesTable({
  colors,
  year,
  periodLabel,
  trades,
  allTrades,
  outcome,
  onOutcome,
  onEdit,
  onChanged,
}: {
  colors: ThemeColors;
  year: number;
  periodLabel: string;
  trades: PnlEntry[];
  allTrades: PnlEntry[];
  outcome: TradeOutcome;
  onOutcome: (outcome: TradeOutcome) => void;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const { isDark } = useTheme();
  const equityLedger = useMemo(() => buildEquityReturnLedger(allTrades), [allTrades]);
  const matching = useMemo(() => tradesForFilters(trades, outcome), [trades, outcome]);
  const pager = usePagination(matching, TRADES_TABLE_PAGE_SIZE, `${outcome}|${trades.length}`);

  return (
    <View style={[styles.card, styles.listCard, cardFrame(colors, isDark)]}>
      <View style={styles.tradesCardHead}>
        <View style={[styles.listHead, { flex: 1, minWidth: 0 }]}>
          <View style={[styles.listIcon, { backgroundColor: colors.glow }]}>
            <Activity color={colors.primary} size={16} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.listTitle, { color: colors.foreground }]}>Trades</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {matching.length} trade{matching.length === 1 ? "" : "s"} · {periodLabel}
            </Text>
          </View>
        </View>
        <View style={styles.tradesFilterStack}>
          <SegmentedControl
            variant="solid"
            items={[
              { id: "all", label: "All" },
              { id: "win", label: "Win" },
              { id: "loss", label: "Loss" },
            ]}
            value={outcome}
            onChange={onOutcome}
          />
        </View>
      </View>

      {matching.length ? (
        <View>
          {pager.visible.map((trade, index) => (
            <CompactTradeRow
              key={trade.id}
              trade={trade}
              divider={index > 0}
              equityLedger={equityLedger}
              onEdit={onEdit}
              onChanged={onChanged}
            />
          ))}
          <Pager {...pager} />
        </View>
      ) : (
        <Text style={{ color: colors.muted, paddingVertical: spacing.sm }}>
          No {outcome === "all" ? "" : outcome === "win" ? "winning " : "losing "}
          trades in this period ({year}).
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pnlControlsStack: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 8,
  },
  periodDetailField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 148,
    maxWidth: 240,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  swipeArea: { flex: 1, gap: spacing.md },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  pill: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  hero: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: "hidden",
    flexDirection: "row",
  },
  heroAccent: { width: 4 },
  heroBody: { flex: 1, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md, gap: 2, justifyContent: "center" },
  heroHeadRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroHeadDot: { fontSize: 12, fontWeight: "600" },
  heroHeadTitle: { fontSize: 12, fontWeight: "600" },
  heroValueRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  heroEyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" },
  heroValue: { flex: 1, fontSize: 26, fontWeight: "600", letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  heroStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    flexShrink: 0,
    paddingVertical: 2,
    paddingLeft: 6,
  },
  heroStat: { gap: 2, alignItems: "center", justifyContent: "center" },
  heroStatLabel: { fontSize: 9, fontWeight: "600", letterSpacing: 0.4, textTransform: "uppercase", textAlign: "center" },
  heroStatValue: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"], textAlign: "center" },
  kpiGrid: { gap: spacing.sm },
  kpiRow: { flexDirection: "row", gap: spacing.sm },
  kpiFill: { flex: 1 },
  kpiHead: { flexDirection: "row", alignItems: "center", gap: 7 },
  kpiIcon: { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  card: {
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  kpiLabel: { fontSize: 10, fontWeight: "600", letterSpacing: 1.1, textTransform: "uppercase" },
  kpiValue: { fontSize: 22, fontWeight: "500", letterSpacing: -0.3, fontVariant: ["tabular-nums"] },
  section: { fontSize: 13, fontWeight: "600", letterSpacing: 0.2 },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  chartCol: { flex: 1, alignItems: "center", gap: 4 },
  chartTrack: { height: 96, width: "100%", justifyContent: "flex-end", alignItems: "center" },
  chartLabel: { fontSize: 11, fontWeight: "700" },
  bucketDetail: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  periodSection: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "stretch" },
  chartPanel: { flexGrow: 1.4, flexBasis: "52%", minWidth: 280 },
  periodPanel: { flexGrow: 1, flexBasis: "42%", minWidth: 260 },
  splitGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  splitTile: {
    width: "31.2%",
    flexGrow: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    gap: 4,
    minHeight: 88,
  },
  splitTileLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  splitTileValue: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
  splitTileMeta: { fontSize: 11, lineHeight: 14 },
  track: { height: 8, borderRadius: radii.pill, overflow: "hidden" },
  fill: { height: 8, borderRadius: radii.pill },
  dayHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  modal: { flex: 1, justifyContent: "flex-end" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  delete: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderWidth: 1,
  },
  sheetContent: {
    padding: spacing.lg,
    paddingBottom: 0,
    gap: spacing.sm,
  },
  listCard: { gap: spacing.md },
  listHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  tradesCardHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  tradesFilterStack: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    maxWidth: "100%",
  },
  listIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  listTitle: { fontSize: 15, fontWeight: "700", letterSpacing: 0.1 },
  listTotal: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
  listRow: { paddingVertical: 12, gap: 6 },
  listLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  listName: { flex: 1, fontSize: 15, fontWeight: "600" },
  listAmount: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  listMeta: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  listActions: { flexDirection: "row", alignItems: "center", gap: 18, paddingLeft: spacing.sm },
  tradeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 },
  tradeMain: { flex: 1, minWidth: 0, gap: 3 },
  tradeName: { fontSize: 15, fontWeight: "600", letterSpacing: -0.1 },
  tradeMeta: { fontSize: 12, fontVariant: ["tabular-nums"] },
  tradePnl: { alignItems: "flex-end", gap: 3 },
  tradeAmount: { fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  tradeReturn: { fontSize: 12, fontWeight: "500", fontVariant: ["tabular-nums"] },
  dayBlock: {
    flexDirection: "row",
    borderRadius: radii.lg,
    overflow: "hidden",
  },
  dayAccent: { width: 3 },
  dayBody: { flex: 1, padding: spacing.md, gap: spacing.sm },
  daySplit: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  dateBadge: {
    width: 42,
    height: 44,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  dateMonth: { fontSize: 9, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  dateDay: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"], marginTop: -1 },
  periodRow: { paddingVertical: 12, gap: 8 },
  periodMeta: { fontSize: 12, fontVariant: ["tabular-nums"] },
  splitBar: { flexDirection: "row", height: 4, borderRadius: 2, overflow: "hidden" },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  periodTotal: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  tag: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { fontSize: 9, fontWeight: "700", letterSpacing: 0.6 },
});
