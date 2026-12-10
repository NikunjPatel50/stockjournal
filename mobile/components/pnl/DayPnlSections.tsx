import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Pencil } from "lucide-react-native";
import { PnlTradeActions } from "@/components/pnl/PnlTradeActions";
import { Pager, usePagination } from "@/components/ui/pagination";
import { formatInr, patchPnlTrade, type PnlEntry } from "@/lib/account-data";
import {
  tradeReturnDisplay,
  tradeResultLabel,
  type EquityTradeLedgerRow,
} from "@/lib/equity-book";
import {
  DEFAULT_MARKET_HOLIDAYS,
  deployedCapitalFromLegs,
  parseLegInput,
  pnlFromLegs,
  pnlTradeHoldDays,
  tradeDeployedCapital,
  tradingDaysOpenCount,
  type MarketHoliday,
} from "@/lib/pnl-tracker";
import { spacing } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";

const PAGE_SIZE = 5;

export function DayPnlSections({
  day,
  equityLedger,
  holidays = DEFAULT_MARKET_HOLIDAYS,
  openTrades,
  closedTrades,
  resetKey,
  onEdit,
  onChanged,
}: {
  day: string;
  equityLedger: Map<string, EquityTradeLedgerRow>;
  holidays?: MarketHoliday[];
  openTrades: PnlEntry[];
  closedTrades: PnlEntry[];
  resetKey: string;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  const openPager = usePagination(openTrades, PAGE_SIZE, `open|${resetKey}`);
  const closedPager = usePagination(closedTrades, PAGE_SIZE, `closed|${resetKey}`);
  const closedTotal = useMemo(() => closedTrades.reduce((sum, trade) => sum + trade.pnl, 0), [closedTrades]);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Open trades
          <Text style={{ color: colors.muted, fontWeight: "500" }}>
            {openTrades.length ? ` · ${openTrades.length} open` : " · Still in market"}
          </Text>
        </Text>
        {openTrades.length ? (
          <>
            {openPager.visible.map((trade, index) => (
              <OpenTradeRow
                key={trade.id}
                trade={trade}
                day={day}
                holidays={holidays}
                divider={index > 0}
                onEdit={onEdit}
                onChanged={onChanged}
              />
            ))}
            <Pager {...openPager} />
          </>
        ) : (
          <Text style={{ color: colors.muted, fontSize: 13 }}>No open trades for this day.</Text>
        )}
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
          Closed trades
          <Text style={{ color: colors.muted, fontWeight: "500" }}> · {closedTrades.length} closed</Text>
        </Text>
        {closedTrades.length ? (
          <>
            {closedPager.visible.map((trade, index) => (
              <ClosedTradeRow
                key={trade.id}
                trade={trade}
                divider={index > 0}
                equityLedger={equityLedger}
                holidays={holidays}
                onEdit={onEdit}
                onChanged={onChanged}
              />
            ))}
            <Pager {...closedPager} />
            <View style={[styles.closedTotal, { borderTopColor: colors.border }]}>
              <Text style={{ color: colors.muted, fontSize: 12 }}>Day P&L (closed)</Text>
              <Text style={{ color: closedTotal >= 0 ? colors.profit : colors.loss, fontWeight: "700" }}>
                {formatInr(closedTotal)}
              </Text>
            </View>
          </>
        ) : (
          <Text style={{ color: colors.muted, fontSize: 13 }}>No closed trades for this day.</Text>
        )}
      </View>
    </View>
  );
}

function OpenTradeRow({
  trade,
  day,
  holidays,
  divider,
  onEdit,
  onChanged,
}: {
  trade: PnlEntry;
  day: string;
  holidays: MarketHoliday[];
  divider: boolean;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  const [exitOpen, setExitOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const deployed = tradeDeployedCapital(trade);
  const days = tradingDaysOpenCount(trade.date, day, holidays);

  async function saveExit() {
    const exitPrice = parseLegInput(draft, true);
    if (exitPrice == null) {
      setError("Enter a valid exit price");
      return;
    }
    const amount = pnlFromLegs(trade.quantity, trade.entryPrice, exitPrice);
    if (amount == null) {
      setError("Check qty and entry price");
      return;
    }
    setError("");
    const result = await patchPnlTrade(trade.id, {
      pnl: amount,
      exitPrice,
      exitDate: day,
      capital: deployed ?? trade.capital,
    });
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setExitOpen(false);
    setDraft("");
    onChanged();
  }

  return (
    <View
      style={[
        styles.row,
        divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.rowHead}>
          <Text style={[styles.symbol, { color: colors.foreground }]} numberOfLines={1}>
            {trade.instrument}
          </Text>
          <Text style={[styles.badge, { color: colors.primary }]}>{trade.category === "options" ? "Options" : "Equity"}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>
          Qty {trade.quantity ?? "–"} · Entry {trade.entryPrice != null ? formatInr(trade.entryPrice) : "–"}
          {deployed ? ` · Cap ${formatInr(deployed)}` : ""} · {days}d
        </Text>
        {exitOpen ? (
          <View style={styles.exitRow}>
            <TextInput
              value={draft}
              onChangeText={(value) => {
                setDraft(value);
                setError("");
              }}
              placeholder="Exit (₹)"
              keyboardType="decimal-pad"
              style={[styles.exitInput, { borderColor: colors.border, color: colors.foreground }]}
            />
            <Pressable onPress={() => void saveExit()} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: colors.primaryForeground, fontWeight: "700", fontSize: 12 }}>Save</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setExitOpen(false);
                setDraft("");
                setError("");
              }}
            >
              <Text style={{ color: colors.muted, fontSize: 12 }}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setExitOpen(true)}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>Set exit price to close</Text>
          </Pressable>
        )}
        {error ? <Text style={{ color: colors.loss, fontSize: 12 }}>{error}</Text> : null}
      </View>
      {exitOpen ? null : (
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => onEdit(trade)} style={styles.iconBtn}>
            <Pencil color={colors.foreground} size={16} />
          </Pressable>
          <PnlTradeActions trade={trade} onEdit={onEdit} onChanged={onChanged} hideEdit />
        </View>
      )}
    </View>
  );
}

function ClosedTradeRow({
  trade,
  divider,
  equityLedger,
  holidays,
  onEdit,
  onChanged,
}: {
  trade: PnlEntry;
  divider: boolean;
  equityLedger: Map<string, EquityTradeLedgerRow>;
  holidays: MarketHoliday[];
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
}) {
  const { colors } = useTheme();
  const tone = trade.pnl >= 0 ? colors.profit : colors.loss;
  const legCapital = deployedCapitalFromLegs(trade.quantity, trade.entryPrice);
  const hold = pnlTradeHoldDays(trade, holidays);
  const book = equityLedger.get(trade.id);

  return (
    <View
      style={[
        styles.row,
        divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.rowHead}>
          <Text style={[styles.symbol, { color: colors.foreground }]} numberOfLines={1}>
            {trade.instrument}
          </Text>
          <Text style={{ color: tone, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{formatInr(trade.pnl)}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>
          {trade.category === "options" ? "Options" : "Equity"} · {tradeResultLabel(trade.pnl)}
          {legCapital != null ? ` · Cap ${formatInr(legCapital)}` : ""}
          {trade.category === "equity" && book ? ` · Book ${formatInr(book.equityBefore)}` : ""}
          {hold != null ? ` · Hold ${hold}d` : ""}
          {" · "}
          {tradeReturnDisplay(trade, equityLedger)}
        </Text>
      </View>
      <PnlTradeActions trade={trade} onEdit={onEdit} onChanged={onChanged} />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: spacing.sm },
  rowHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  symbol: { fontSize: 15, fontWeight: "600", flex: 1 },
  badge: { fontSize: 11, fontWeight: "700" },
  actions: { flexDirection: "row", alignItems: "center", gap: 4 },
  iconBtn: { padding: 6 },
  exitRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 4 },
  exitInput: {
    minWidth: 100,
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  saveBtn: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  closedTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
});