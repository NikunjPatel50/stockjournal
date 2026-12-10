import { Alert, Linking } from "react-native";
import { LineChart, Pencil, Trash2 } from "lucide-react-native";
import { deletePnlTrade, formatInr, type PnlEntry } from "@/lib/account-data";
import { tradingViewDailyUrl } from "@/lib/tradingview";
import { RowMenu } from "@/components/ui/row-menu";

export function PnlTradeActions({
  trade,
  onEdit,
  onChanged,
  hideEdit = false,
}: {
  trade: PnlEntry;
  onEdit: (trade: PnlEntry) => void;
  onChanged: () => void;
  hideEdit?: boolean;
}) {
  function confirmDelete() {
    Alert.alert("Delete this trade?", `${trade.instrument} · ${formatInr(trade.pnl)}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deletePnlTrade(trade.id).then((result) => {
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

  function openChart() {
    const url = tradingViewDailyUrl(trade.instrument, trade.category === "options" ? "Options" : "Equities");
    if (!url) return;
    void Linking.openURL(url);
  }

  return (
    <RowMenu
      title={trade.instrument}
      actions={[
        { label: "Chart", icon: LineChart, onPress: openChart },
        ...(hideEdit ? [] : [{ label: "Edit", icon: Pencil, onPress: () => onEdit(trade) }]),
        { label: "Delete", icon: Trash2, danger: true, onPress: confirmDelete },
      ]}
    />
  );
}
