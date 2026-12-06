import { useEffect, useMemo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";
import { radii, spacing } from "@/lib/theme";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function toYmd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function display(value: string) {
  const date = parseYmd(value);
  if (!date) return "";
  return `${DAYS_SHORT[date.getDay()]}, ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** Tappable date input that expands an inline month calendar. Value is YYYY-MM-DD or "". */
export function DateField({
  value,
  onChange,
  placeholder = "Select date",
  optional = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  optional?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const date = parseYmd(value) ?? new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return;
    const date = parseYmd(value) ?? new Date();
    setCursor(new Date(date.getFullYear(), date.getMonth(), 1));
  }, [open, value]);

  const today = toYmd(new Date());
  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const cells = useMemo(() => {
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const list: Array<string | null> = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= days; day += 1) list.push(toYmd(new Date(year, month, day)));
    while (list.length % 7) list.push(null);
    return list;
  }, [month, year]);

  function pick(next: string) {
    onChange(next);
    setOpen(false);
  }

  const label = display(value);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `Date ${label}` : placeholder}
        onPress={() => {
          Keyboard.dismiss();
          setOpen((current) => !current);
        }}
        style={[
          styles.field,
          { borderColor: open ? colors.primary : colors.border, backgroundColor: colors.surface },
        ]}
      >
        <Text style={[styles.value, { color: label ? colors.foreground : colors.muted }]}>{label || placeholder}</Text>
        <CalendarDays color={open ? colors.primary : colors.muted} size={18} strokeWidth={1.85} />
      </Pressable>

      {open ? (
        <View style={[styles.calendar, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <View style={styles.head}>
            <Pressable
              accessibilityLabel="Previous month"
              hitSlop={8}
              onPress={() => setCursor(new Date(year, month - 1, 1))}
              style={[styles.nav, { borderColor: colors.border }]}
            >
              <ChevronLeft color={colors.foreground} size={16} />
            </Pressable>
            <Text style={[styles.month, { color: colors.foreground }]}>
              {MONTHS[month]} {year}
            </Text>
            <Pressable
              accessibilityLabel="Next month"
              hitSlop={8}
              onPress={() => setCursor(new Date(year, month + 1, 1))}
              style={[styles.nav, { borderColor: colors.border }]}
            >
              <ChevronRight color={colors.foreground} size={16} />
            </Pressable>
          </View>

          <View style={styles.row}>
            {WEEKDAYS.map((day, index) => (
              <Text key={`${day}${index}`} style={[styles.weekday, { color: colors.muted }]}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell, index) => {
              if (!cell) return <View key={`blank${index}`} style={styles.cell} />;
              const selected = cell === value;
              const isToday = cell === today;
              return (
                <Pressable key={cell} onPress={() => pick(cell)} style={styles.cell}>
                  <View
                    style={[
                      styles.dayDot,
                      selected && { backgroundColor: colors.primary },
                      !selected && isToday && { borderColor: colors.primary, borderWidth: 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        { color: selected ? colors.primaryForeground : colors.foreground },
                        (selected || isToday) && { fontWeight: "700" },
                      ]}
                    >
                      {Number(cell.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            {optional && value ? (
              <Pressable hitSlop={8} onPress={() => pick("")}>
                <Text style={[styles.action, { color: colors.muted }]}>Clear</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable hitSlop={8} onPress={() => pick(today)}>
              <Text style={[styles.action, { color: colors.primary }]}>Today</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  value: { fontSize: 16 },
  calendar: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.sm,
    gap: 6,
  },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 4 },
  nav: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  month: { fontSize: 15, fontWeight: "700" },
  row: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 40, alignItems: "center", justifyContent: "center" },
  dayDot: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayText: { fontSize: 14, fontVariant: ["tabular-nums"] },
  footer: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6, paddingTop: 4 },
  action: { fontSize: 14, fontWeight: "700" },
});
