import { Alert, Linking } from "react-native";
import { Copy, LineChart, Pencil, Trash2 } from "lucide-react-native";
import { deleteJournalTrade, duplicateJournalTrade, formatInr, type MobileTrade } from "@/lib/account-data";
import { tradingViewDailyUrl } from "@/lib/tradingview";
import { RowMenu } from "@/components/ui/row-menu";

export function JournalActions({
  trade,
  onEdit,
  onChanged,
}: {
  trade: MobileTrade;
  onEdit: (trade: MobileTrade) => void;
  onChanged: () => void;
  menu?: boolean;
}) {
  function confirmDelete() {
    Alert.alert("Delete this trade?", `${trade.ticker} · ${formatInr(trade.pnl)}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deleteJournalTrade(trade.id).then((result) => {
            if ("error" in result) {
              Alert.alert("Could not delete", result.error);
              return;
            }
            onChanged();
          });
        },
      },
    ]);
  }

  function duplicate() {
    void duplicateJournalTrade(trade.id).then((result) => {
      if ("error" in result) {
        Alert.alert("Could not duplicate", result.error);
        return;
      }
      onChanged();
    });
  }

  function openChart() {
    const url = tradingViewDailyUrl(trade.ticker, trade.assetClass);
    if (!url) return;
    void Linking.openURL(url);
  }

  return (
    <RowMenu
      title={trade.ticker}
      actions={[
        { label: "Chart", icon: LineChart, onPress: openChart },
        { label: "Edit", icon: Pencil, onPress: () => onEdit(trade) },
        { label: "Duplicate", icon: Copy, onPress: duplicate },
        { label: "Delete", icon: Trash2, danger: true, onPress: confirmDelete },
      ]}
    />
  );
}
