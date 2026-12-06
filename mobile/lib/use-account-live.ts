import { useEffect } from "react";
import { cachedAccountData, subscribeAccountData, type MobileTrade, type PnlEntry } from "@/lib/account-data";

/** Keep local screen state in sync when journal or P/L trades change in the cloud. */
export function useAccountLive(
  setTrades?: (trades: MobileTrade[]) => void,
  setPnl?: (pnl: PnlEntry[]) => void
) {
  useEffect(() => {
    return subscribeAccountData(() => {
      const cached = cachedAccountData();
      if (!cached) return;
      setTrades?.(cached.trades);
      setPnl?.(cached.pnl);
    });
  }, [setTrades, setPnl]);
}
