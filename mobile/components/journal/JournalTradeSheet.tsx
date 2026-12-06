import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Input } from "@/components/ui/primitives";
import { KeyboardSheet } from "@/components/ui/keyboard-sheet";
import { DateField } from "@/components/ui/date-field";
import { addJournalTrade, updateJournalTrade, type JournalDraft, type MobileTrade } from "@/lib/account-data";
import { radii, spacing } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";

function todayYmd() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function datePart(value: string) {
  return /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] ?? "";
}

export function JournalTradeSheet({
  visible,
  trade,
  assetClass,
  onClose,
  onSaved,
}: {
  visible: boolean;
  trade: MobileTrade | null;
  assetClass: "Equities" | "Options";
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const { colors } = useTheme();
  const tickerRef = useRef<TextInput>(null);
  const pnlRef = useRef<TextInput>(null);
  const notesRef = useRef<TextInput>(null);
  const [ticker, setTicker] = useState("");
  const [kind, setKind] = useState<"Equities" | "Options">(assetClass);
  const [status, setStatus] = useState<"Closed" | "Active">("Closed");
  const [entryDate, setEntryDate] = useState(todayYmd());
  const [pnl, setPnl] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTicker(trade?.ticker ?? "");
    setKind(trade?.assetClass === "Options" ? "Options" : trade ? "Equities" : assetClass);
    setStatus(trade?.status === "Active" ? "Active" : "Closed");
    setEntryDate(trade ? datePart(trade.entryDate) || todayYmd() : todayYmd());
    setPnl(trade ? String(trade.pnl) : "");
    setNotes(trade?.notes ?? "");
    setError("");
  }, [assetClass, trade, visible]);

  async function save() {
    if (!ticker.trim()) {
      setError("Enter a ticker");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate.trim())) {
      setError("Pick an entry date");
      return;
    }
    const amount = Number(pnl.trim() || "0");
    if (Number.isNaN(amount)) {
      setError("Enter a P&L amount");
      return;
    }
    const direction = trade?.direction === "Short" ? "Short" : "Long";
    const draft: JournalDraft = {
      ticker,
      assetClass: kind,
      direction,
      status,
      entryDate: entryDate.trim(),
      exitDate: trade ? datePart(trade.exitDate) : "",
      pnl: amount,
      notes,
    };
    setSaving(true);
    const result = trade ? await updateJournalTrade(trade.id, draft) : await addJournalTrade(draft);
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    await onSaved();
  }

  return (
    <KeyboardSheet
      visible={visible}
      onClose={onClose}
      sheetStyle={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
      contentStyle={styles.sheetContent}
    >
      <Text style={[styles.section, { color: colors.foreground }]}>{trade ? "Edit Trade" : "Log Trade"}</Text>

      <Text style={[styles.label, { color: colors.muted }]}>Date</Text>
      <DateField value={entryDate} onChange={setEntryDate} />

      <View style={styles.pills}>
        {(["Equities", "Options"] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => setKind(value)}
            style={[
              styles.pill,
              {
                backgroundColor: kind === value ? colors.primary : colors.background,
                borderColor: kind === value ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={{ color: kind === value ? colors.primaryForeground : colors.foreground, fontWeight: "600", letterSpacing: 0.4 }}>
              {value === "Options" ? "Options" : "Stocks"}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.label, { color: colors.muted }]}>Ticker</Text>
      <Input
        ref={tickerRef}
        value={ticker}
        onChangeText={setTicker}
        placeholder="RELIANCE"
        autoCapitalize="characters"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => pnlRef.current?.focus()}
      />

      <Text style={[styles.label, { color: colors.muted }]}>Status</Text>
      <View style={styles.pills}>
        {(["Closed", "Active"] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => setStatus(value)}
            style={[
              styles.pill,
              {
                backgroundColor: status === value ? colors.primary : colors.background,
                borderColor: status === value ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={{ color: status === value ? colors.primaryForeground : colors.foreground, fontWeight: "600", letterSpacing: 0.4 }}>
              {value}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.label, { color: colors.muted }]}>P&L (₹)</Text>
      <Input
        ref={pnlRef}
        value={pnl}
        onChangeText={setPnl}
        placeholder="+ profit / − loss"
        keyboardType="numbers-and-punctuation"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => notesRef.current?.focus()}
      />

      <Text style={[styles.label, { color: colors.muted }]}>Note</Text>
      <Input ref={notesRef} value={notes} onChangeText={setNotes} placeholder="Optional" returnKeyType="done" />

      {error ? <Text style={{ color: colors.loss }}>{error}</Text> : null}
      <Button label={trade ? "Save" : "Log Trade"} loading={saving} onPress={() => void save()} />
    </KeyboardSheet>
  );
}

const styles = StyleSheet.create({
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
  section: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
    paddingRight: 44,
    minHeight: 32,
    textAlignVertical: "center",
  },
  label: { fontSize: 12 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  pill: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});