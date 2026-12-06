"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { JournalHeader } from "@/components/journal/journal-header";
import { JournalTickerMarquee } from "@/components/journal/journal-ticker-marquee";
import { JournalSummaryBar } from "@/components/journal/journal-summary-bar";
import { JournalTable } from "@/components/journal/journal-table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useMarketQuotes } from "@/hooks/use-market-quotes";
import { useEarningsDates } from "@/hooks/use-earnings-dates";
import {
  computeJournalSummary,
  emptyFilters,
  filterJournalTrades,
  formatMarketPrice,
  type JournalFilters,
  type JournalTrade,
} from "@/lib/journal-types";
import { useTodayDailyPnl } from "@/hooks/use-today-daily-pnl";
import { computeFilteredPnl, computeOpenPositionsLiveSummaries } from "@/lib/trade-pnl";
import { enrichSavedTradeFundamentals } from "@/lib/trade-fundamentals";
import { useJournalTrades } from "@/components/journal-trades-provider";
import {
  useJournalMarket,
  useRegionTrades,
} from "@/components/journal/journal-market-provider";
import { useSettings } from "@/components/settings/settings-provider";
import {
  isFirstTradeInMarketRegion,
  resolveTradeRegionId,
} from "@/lib/journal-market-regions";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";

const AddTradeModal = dynamic(
  () =>
    import("@/components/journal/add-trade-modal").then((mod) => ({
      default: mod.AddTradeModal,
    })),
  { ssr: false }
);

const PartialExitModal = dynamic(
  () =>
    import("@/components/journal/partial-exit-modal").then((mod) => ({
      default: mod.PartialExitModal,
    })),
  { ssr: false }
);

function tradesToCsv(trades: JournalTrade[]) {
  const headers = [
    "id",
    "ticker",
    "assetClass",
    "direction",
    "outcome",
    "status",
    "strategy",
    "entryDate",
    "exitDate",
    "entryPrice",
    "exitPrice",
    "quantity",
    "fees",
    "pnl",
    "roi",
    "tags",
    "notes",
  ];
  const rows = trades.map((t) =>
    [
      t.id,
      t.ticker,
      t.assetClass,
      t.direction,
      t.outcome,
      t.status ?? "Closed",
      t.strategy,
      t.entryDate,
      t.exitDate,
      t.entryPrice,
      t.exitPrice,
      t.quantity,
      t.fees,
      t.pnl,
      t.roi,
      t.tags.join("|"),
      `"${t.notes.replace(/"/g, '""')}"`,
    ].join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export default function JournalPage() {
  const router = useRouter();
  const { trades: allTrades, setTrades, hydrated: tradesHydrated } =
    useJournalTrades();
  const { setActiveRegionId } = useJournalMarket();
  const { settings } = useSettings();
  const defaultCurrency = settings.profile.currency;
  const { trades: regionTrades, currency: activeCurrency } = useRegionTrades();
  const stockTrades = useMemo(
    () => regionTrades.filter((trade) => trade.assetClass !== "Options"),
    [regionTrades]
  );
  const [filters, setFilters] = useState<JournalFilters>(emptyFilters);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<JournalTrade | null>(null);
  const [partialExitTrade, setPartialExitTrade] = useState<JournalTrade | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);

  const openEditTrade = useCallback((trade: JournalTrade) => {
    setEditingTrade(trade);
    setModalOpen(true);
  }, []);

  const filtered = useMemo(
    () => filterJournalTrades(stockTrades, filters),
    [stockTrades, filters]
  );
  const activeTrades = useMemo(
    () => filtered.filter((t) => (t.status ?? "Closed") === "Active"),
    [filtered]
  );
  const closedTrades = useMemo(
    () => filtered.filter((t) => (t.status ?? "Closed") === "Closed"),
    [filtered]
  );
  const activePoolCount = useMemo(
    () => stockTrades.filter((t) => (t.status ?? "Closed") === "Active").length,
    [stockTrades]
  );
  const closedPoolCount = useMemo(
    () => stockTrades.filter((t) => (t.status ?? "Closed") === "Closed").length,
    [stockTrades]
  );
  const summary = useMemo(() => computeJournalSummary(filtered), [filtered]);

  const { getEarningsDate, loading: earningsLoading } = useEarningsDates(
    stockTrades,
    activeCurrency
  );

  const { getQuote, quoteRevision } = useMarketQuotes();
  const livePnl = useTodayDailyPnl(stockTrades, activeCurrency);

  const filteredPnlRef = useRef<ReturnType<typeof computeFilteredPnl> | null>(
    null
  );
  const filteredPnl = useMemo(() => {
    const next = computeFilteredPnl(filtered, getQuote, activeCurrency);
    const prev = filteredPnlRef.current;
    if (
      prev &&
      prev.totalPnl === next.totalPnl &&
      prev.activeCount === next.activeCount &&
      prev.pricedActiveCount === next.pricedActiveCount
    ) {
      return prev;
    }
    filteredPnlRef.current = next;
    return next;
  }, [filtered, getQuote, quoteRevision, activeCurrency]);

  const openLiveSummariesRef = useRef<ReturnType<
    typeof computeOpenPositionsLiveSummaries
  > | null>(null);
  const { openPositionsNetPnl, plannedProfitLoss } = useMemo(() => {
    const next = computeOpenPositionsLiveSummaries(
      activeTrades,
      getQuote,
      activeCurrency
    );
    const prev = openLiveSummariesRef.current;
    if (
      prev &&
      prev.netPnl.totalPnl === next.netPnl.totalPnl &&
      prev.netPnl.totalRoi === next.netPnl.totalRoi &&
      prev.netPnl.activeCount === next.netPnl.activeCount &&
      prev.netPnl.pricedCount === next.netPnl.pricedCount &&
      prev.planned.totalPlannedProfit === next.planned.totalPlannedProfit &&
      prev.planned.totalPlannedLoss === next.planned.totalPlannedLoss &&
      prev.planned.accumulatedReward === next.planned.accumulatedReward &&
      prev.planned.accumulatedRisk === next.planned.accumulatedRisk &&
      prev.planned.pricedCount === next.planned.pricedCount &&
      prev.planned.activeCount === next.planned.activeCount
    ) {
      return {
        openPositionsNetPnl: prev.netPnl,
        plannedProfitLoss: prev.planned,
      };
    }
    openLiveSummariesRef.current = next;
    return {
      openPositionsNetPnl: next.netPnl,
      plannedProfitLoss: next.planned,
    };
  }, [activeTrades, getQuote, quoteRevision, activeCurrency]);

  const handleSave = useCallback(
    (trade: JournalTrade) => {
      const isNewTrade = !allTrades.some((t) => t.id === trade.id);
      const opensNewMarket =
        isNewTrade &&
        isFirstTradeInMarketRegion(trade, allTrades, defaultCurrency);

      setTrades((prev) => {
        const exists = prev.some((t) => t.id === trade.id);
        if (exists) return prev.map((t) => (t.id === trade.id ? trade : t));
        return [trade, ...prev];
      });

      if (opensNewMarket) {
        const regionId = resolveTradeRegionId(trade, defaultCurrency);
        setActiveRegionId(regionId);
        router.push("/dashboard");
      }

      void enrichSavedTradeFundamentals(trade, activeCurrency, setTrades);
    },
    [
      allTrades,
      defaultCurrency,
      activeCurrency,
      setTrades,
      setActiveRegionId,
      router,
    ]
  );

  const handleDelete = useCallback((ids: string[]) => {
    setDeleteTarget(ids);
  }, []);

  const confirmDelete = useCallback(() => {
    if (!deleteTarget?.length) return;

    const removed = allTrades.filter((t) => deleteTarget.includes(t.id));
    setTrades((prev) => prev.filter((t) => !deleteTarget.includes(t.id)));
    setDeleteTarget(null);

    if (removed.length === 1) {
      toast.success(`${removed[0].ticker} removed from your journal`);
      return;
    }

    toast.success(`${removed.length} trades removed from your journal`);
  }, [deleteTarget, allTrades, setTrades]);

  const deleteDialogCopy = useMemo(() => {
    if (!deleteTarget?.length) {
      return { title: "Delete trade?", description: "" };
    }

    if (deleteTarget.length === 1) {
      const trade = allTrades.find((t) => t.id === deleteTarget[0]);
      const label = trade?.ticker ?? "this trade";
      return {
        title: `Delete ${label}?`,
        description:
          "This trade will be permanently removed from your journal. You can't undo this action.",
      };
    }

    return {
      title: `Delete ${deleteTarget.length} trades?`,
      description:
        "These trades will be permanently removed from your journal. You can't undo this action.",
    };
  }, [deleteTarget, allTrades]);

  const handleDuplicate = useCallback(
    (trade: JournalTrade) => {
      const copy: JournalTrade = {
        ...trade,
        id: crypto.randomUUID(),
        ticker: `${trade.ticker}`,
        notes: `${trade.notes} (duplicate)`,
        executions: trade.executions.map((e) => ({
          ...e,
          id: crypto.randomUUID(),
        })),
      };
      setTrades((prev) => [copy, ...prev]);
    },
    [setTrades]
  );

  const handlePartialExit = useCallback(
    (result: {
      closedLot: JournalTrade;
      updatedActive: JournalTrade | null;
    }) => {
      const originalId = result.updatedActive?.id ?? result.closedLot.id;
      setTrades((prev) => {
        const withoutOriginal = prev.filter((t) => t.id !== originalId);
        if (result.updatedActive) {
          return [result.closedLot, result.updatedActive, ...withoutOriginal];
        }
        return [result.closedLot, ...withoutOriginal];
      });
      setPartialExitTrade(null);
      toast.success(
        result.updatedActive
          ? `Partial exit recorded — ${result.updatedActive.quantity} share${result.updatedActive.quantity === 1 ? "" : "s"} still active`
          : `${result.closedLot.ticker} fully closed`
      );
    },
    [setTrades]
  );

  const handleExitAtMarket = useCallback(
    (closedLot: JournalTrade) => {
      setTrades((prev) =>
        prev.map((trade) => (trade.id === closedLot.id ? closedLot : trade))
      );
      toast.success(
        `${closedLot.ticker} closed at ${formatMarketPrice(closedLot.exitPrice ?? 0, activeCurrency)}`
      );
    },
    [setTrades, activeCurrency]
  );

  const handleExportCsv = useCallback(() => {
    const csv = tradesToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tradetracker-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filtered]);

  function handleImportFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const lines = text.trim().split(/\r?\n/).slice(1);
      if (!lines.length) {
        alert("No rows found in CSV.");
        return;
      }
      const imported = lines.flatMap((line, index) => {
        const cols = line.split(",");
        if (cols.length < 12) return [];
        const hasStatusCol =
          cols[5] === "Active" || cols[5] === "Closed";
        const o = hasStatusCol ? 1 : 0;
        const status = (
          hasStatusCol ? cols[5] : "Closed"
        ) as JournalTrade["status"];
        const entryPrice = Number(cols[8 + o]);
        const exitPrice = Number(cols[9 + o]);
        const quantity = Number(cols[10 + o]);
        const fees = Number(cols[11 + o] ?? 0);
        const pnl = Number(cols[12 + o] ?? 0);
        const direction = (cols[3] === "Short" ? "Short" : "Long") as
          | "Long"
          | "Short";
        const trade: JournalTrade = {
          id: crypto.randomUUID(),
          ticker: (cols[1] || `IMP${index}`).toUpperCase(),
          assetClass: (["Equities", "Options", "Crypto", "Forex"].includes(
            cols[2]
          )
            ? cols[2]
            : "Equities") as JournalTrade["assetClass"],
          direction,
          status,
          outcome: Math.abs(pnl) < 1 ? "Breakeven" : pnl > 0 ? "Win" : "Loss",
          strategy: cols[5 + o] || "Breakout",
          tags: cols[14 + o]
            ? cols[14 + o].split("|").filter(Boolean)
            : ["Imported"],
          entryDate: cols[6 + o] || new Date().toISOString(),
          exitDate: cols[7 + o] || new Date().toISOString(),
          entryPrice: entryPrice || 1,
          exitPrice: exitPrice || 1,
          quantity: quantity || 1,
          fees: fees || 0,
          stopLoss: entryPrice || 1,
          profitTarget: exitPrice || 1,
          pnl,
          roi: Number(cols[13 + o] ?? 0),
          holdTimeHours: 1,
          riskReward: "1:1.0",
          plannedRisk: 0,
          realizedRisk: pnl < 0 ? Math.abs(pnl) : 0,
          mindset: 3,
          notes: cols[15 + o]?.replace(/^"|"$/g, "") || "Imported from CSV",
          psychology: [],
          executions: [],
          screenshots: [],
        };
        return [trade];
      });

      if (!imported.length) {
        alert("Could not parse CSV rows.");
        return;
      }
      setTrades((prev) => [...imported, ...prev]);
      alert(`Imported ${imported.length} trade(s).`);
    };
    reader.readAsText(file);
  }

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <JournalHeader
        filters={filters}
        onFiltersChange={setFilters}
        onLogTrade={() => {
          setEditingTrade(null);
          setModalOpen(true);
        }}
        onExportCsv={handleExportCsv}
        onImportFile={handleImportFile}
      />

      <JournalTickerMarquee />

      <JournalSummaryBar
        summary={summary}
        livePnl={livePnl}
        filteredPnl={filteredPnl}
        openPositionsNetPnl={openPositionsNetPnl}
        plannedProfitLoss={plannedProfitLoss}
        livePnlLoading={livePnl.loading || livePnl.quotesLoading}
        liveDataReady={tradesHydrated}
        displayCurrency={activeCurrency}
      />

      <div className="space-y-6">
        <JournalTable
          title="Active Trade Log"
          trades={activeTrades}
          totalTradeCount={activePoolCount}
          displayCurrency={activeCurrency}
          getEarningsDate={getEarningsDate}
          earningsLoading={earningsLoading}
          onEdit={openEditTrade}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          onPartialExit={setPartialExitTrade}
          onExitAtMarket={handleExitAtMarket}
        />

        {closedPoolCount > 0 ? (
          <JournalTable
            title="Closed Trades"
            collapsible
            trades={closedTrades}
            totalTradeCount={closedPoolCount}
            displayCurrency={activeCurrency}
            enableLiveQuotes={false}
            getEarningsDate={getEarningsDate}
            earningsLoading={earningsLoading}
            onEdit={openEditTrade}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
          />
        ) : null}
      </div>

      <PartialExitModal
        open={partialExitTrade !== null}
        onOpenChange={(open) => {
          if (!open) setPartialExitTrade(null);
        }}
        trade={partialExitTrade}
        onConfirm={handlePartialExit}
      />

      <AddTradeModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditingTrade(null);
        }}
        initialTrade={editingTrade}
        trades={regionTrades}
        onSave={handleSave}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-rose-500/10 text-rose-600">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>{deleteDialogCopy.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialogCopy.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {deleteTarget && deleteTarget.length > 1
                ? "Keep trades"
                : "Keep trade"}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-600/90"
              onClick={confirmDelete}
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
