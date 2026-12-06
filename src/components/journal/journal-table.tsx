"use client";

import {
  Fragment,
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  LineChart,
  LogOut,
  Pencil,
  Split,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  AnimatedCurrency,
  AnimatedNumber,
  AnimatedPercent,
} from "@/components/ui/animated-number";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useJournalMarket } from "@/components/journal/journal-market-provider";
import {
  displayTradeOutcome,
  formatHoldTime,
  formatMarketPrice,
  formatSignedMoney,
  outcomeFromPnl,
  resolveTradeHoldHours,
  type JournalTrade,
} from "@/lib/journal-types";
import {
  subscribeHoldTimeClock,
  useHoldTimeClock,
} from "@/hooks/use-hold-time-clock";
import { applyPartialExit } from "@/lib/partial-exit";
import { resolveTradePnlDisplay, resolveMaxProfitLossDisplay, formatTradeRiskReward, computeActivePortfolioWeights } from "@/lib/trade-pnl";
import {
  computeTradeDailyPnlFromQuote,
  toActivePositionPnlInput,
} from "@/lib/active-position-daily-pnl";
import {
  loadJournalColumnPrefs,
  saveJournalColumnPrefs,
  sanitizeJournalColumnOrder,
  type JournalColumnPrefs,
} from "@/lib/journal-column-prefs";
import { JournalColumnsMenu } from "@/components/journal/journal-columns-menu";
import { formatDateTimeFieldValue } from "@/components/journal/datetime-field";
import { MarketSessionTimer } from "@/components/journal/market-session-timer";
import { TargetStopProgressBar } from "@/components/journal/target-stop-progress-bar";
import { useEarningsDates } from "@/hooks/use-earnings-dates";
import { useMarketQuotes, useTradeQuote, type ClientMarketQuote } from "@/hooks/use-market-quotes";
import { useIsJournalCompact, useIsMobile } from "@/hooks/use-media-query";
import type { CurrencyCode } from "@/lib/settings";
import { DEFAULT_CURRENCY } from "@/lib/settings";
import { openTradingViewDailyChart } from "@/lib/tradingview";
import { parseEarningsDisplayDate, type EarningsDateInfo } from "@/lib/yahoo-earnings";
import { APP_CARD_SURFACE_CLASS } from "@/lib/app-shell";
import {
  cn,
  NUMERIC_CLASS,
  tradeBadgeActive,
  tradeBadgeNegative,
  tradeBadgeNeutral,
  tradeBadgePositive,
} from "@/lib/utils";

const CELL_X = "px-3";
const CELL_CENTER = "flex w-full items-center justify-center text-center";
const EXPAND_COL_WIDTH = "1.75rem";
/** Room for exit, partial, chart, edit, duplicate, and delete. */
const ACTIONS_COL_WIDTH = "13.25rem";
const DEFAULT_CLOSED_TABLE_PAGE_SIZE = 20;
const NARROW_COLUMN_WIDTHS: Record<string, string> = {
  quantity: "2.75rem",
  riskReward: "3.5rem",
  holdTimeHours: "3.25rem",
  actions: ACTIONS_COL_WIDTH,
};
const NARROW_COLUMN_CLASS: Record<string, string> = {
  quantity: "w-11 max-w-11 px-1",
  riskReward: "w-14 max-w-14 px-1",
  holdTimeHours: "w-[3.25rem] max-w-[3.25rem] px-1",
  actions: "w-[13.25rem] min-w-[13.25rem] max-w-[13.25rem] px-1",
  targetStopProgress: "min-w-[9rem] px-1.5",
};

function tradeQuoteDisplayFieldsEqual(a: JournalTrade, b: JournalTrade) {
  return (
    a.id === b.id &&
    a.status === b.status &&
    a.assetClass === b.assetClass &&
    a.ticker === b.ticker &&
    a.direction === b.direction &&
    a.entryPrice === b.entryPrice &&
    a.exitPrice === b.exitPrice &&
    a.quantity === b.quantity &&
    a.pnl === b.pnl &&
    a.profitTarget === b.profitTarget &&
    a.stopLoss === b.stopLoss
  );
}

function tradeHoldFieldsEqual(a: JournalTrade, b: JournalTrade) {
  return (
    a.id === b.id &&
    a.status === b.status &&
    a.entryDate === b.entryDate &&
    a.exitDate === b.exitDate
  );
}

function TradeHoldTime({
  trade,
  className,
  activeClassName,
}: {
  trade: JournalTrade;
  className?: string;
  activeClassName?: string;
}) {
  const now = useHoldTimeClock(60_000);
  const hours = resolveTradeHoldHours(trade, now);
  const isActive = (trade.status ?? "Closed") === "Active";

  return (
    <span
      className={cn(
        className,
        isActive && activeClassName
      )}
    >
      {formatHoldTime(hours)}
    </span>
  );
}

const MemoTradeHoldTime = memo(TradeHoldTime, (prev, next) =>
  tradeHoldFieldsEqual(prev.trade, next.trade) &&
  prev.className === next.className &&
  prev.activeClassName === next.activeClassName
);

function journalCellClass(columnId: string) {
  return cn(
    columnId === "expand" ? "w-7 px-0" : CELL_X,
    NARROW_COLUMN_CLASS[columnId],
    columnId === "currentPrice" && "pr-4 sm:pr-5",
    columnId === "pnl" && "pl-4 sm:pl-5",
    "overflow-x-clip py-2 align-middle text-center text-sm [text-align:center]"
  );
}

function journalHeaderClass(columnId: string) {
  return cn(
    columnId === "expand" ? "w-7 px-0" : CELL_X,
    NARROW_COLUMN_CLASS[columnId],
    columnId === "currentPrice" && "pr-4 sm:pr-5",
    columnId === "pnl" && "pl-4 sm:pl-5",
    "h-8 overflow-x-clip py-2 align-middle text-center [text-align:center]"
  );
}

function StaticHeader({ label }: { label: string }) {
  return (
    <span className="block w-full text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
      {label}
    </span>
  );
}

function SortHeader({
  label,
  sorted,
}: {
  label: string;
  sorted: false | "asc" | "desc";
}) {
  return (
    <span
      className={cn(
        "group inline-flex w-full items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        sorted ? "text-foreground" : "text-muted-foreground"
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "inline-flex shrink-0 normal-case tracking-normal",
          !sorted && "opacity-35 transition-opacity group-hover:opacity-70"
        )}
        aria-hidden
      >
        {sorted === "asc" ? (
          <ArrowUp className="size-3 text-foreground" />
        ) : sorted === "desc" ? (
          <ArrowDown className="size-3 text-foreground" />
        ) : (
          <ArrowUpDown className="size-3" />
        )}
      </span>
    </span>
  );
}

function outcomeBadgeClass(outcome: JournalTrade["outcome"]) {
  if (outcome === "Win") return tradeBadgePositive;
  if (outcome === "Loss") return tradeBadgeNegative;
  return "border-border bg-muted/50 text-foreground";
}

function hasStopAboveEntry(trade: JournalTrade): boolean {
  const { entryPrice, stopLoss } = trade;
  if (!entryPrice || !stopLoss || stopLoss <= 0) return false;
  return hasDistinctLevel(stopLoss, entryPrice) && stopLoss > entryPrice;
}

type RowAccentCategory = "profit" | "loss" | "stopAboveEntry";

function resolveRowAccentCategory(
  trade: JournalTrade,
  livePnl?: number
): RowAccentCategory | null {
  if (hasStopAboveEntry(trade)) return "stopAboveEntry";
  const pnl = livePnl ?? trade.pnl;
  if (pnl > 0) return "profit";
  if (pnl < 0) return "loss";
  return null;
}

function rowAccentBorderColor(trade: JournalTrade, livePnl?: number) {
  if (hasStopAboveEntry(trade)) {
    return "border-l-sky-600 dark:border-l-sky-400";
  }
  const pnl = livePnl ?? trade.pnl;
  if (pnl > 0) return "border-l-emerald-500";
  if (pnl < 0) return "border-l-rose-500";
  if (trade.status === "Active") return "border-l-emerald-500/70";
  return "border-l-transparent";
}

function rowAccentClass(trade: JournalTrade, livePnl?: number) {
  return cn(
    "border-l-[3px] bg-card hover:bg-muted/30",
    rowAccentBorderColor(trade, livePnl)
  );
}

function compactRowAccentClass(trade: JournalTrade, livePnl?: number) {
  return cn(
    "border-l-2 bg-card",
    rowAccentBorderColor(trade, livePnl)
  );
}

function rowLegendHighlightClass(
  category: RowAccentCategory | null,
  highlightedCategory: RowAccentCategory | null
) {
  if (!highlightedCategory) return "";
  if (category === highlightedCategory) {
    if (category === "profit") {
      return "bg-emerald-500/[0.12] ring-1 ring-inset ring-emerald-500/25 dark:bg-emerald-500/15";
    }
    if (category === "loss") {
      return "bg-rose-500/[0.12] ring-1 ring-inset ring-rose-500/25 dark:bg-rose-500/15";
    }
    return "bg-sky-500/[0.12] ring-1 ring-inset ring-sky-500/25 dark:bg-sky-500/15";
  }
  return "opacity-35 saturate-50";
}

const LiveRowColorLegend = memo(function LiveRowColorLegend({
  trades,
  displayCurrency,
  highlightedCategory,
  onCategoryHover,
}: {
  trades: JournalTrade[];
  displayCurrency: CurrencyCode;
  highlightedCategory: RowAccentCategory | null;
  onCategoryHover: (category: RowAccentCategory | null) => void;
}) {
  const { getQuote, quoteRevision } = useMarketQuotes();
  const countsRef = useRef({ profit: 0, loss: 0, stopAboveEntry: 0 });
  const counts = useMemo(() => {
    const result = { profit: 0, loss: 0, stopAboveEntry: 0 };
    for (const trade of trades) {
      const isActive = (trade.status ?? "Closed") === "Active";
      const livePnl = isActive
        ? resolveTradePnlDisplay(trade, getQuote(trade), displayCurrency).pnl
        : undefined;
      const category = resolveRowAccentCategory(trade, livePnl);
      if (category) result[category] += 1;
    }
    const prev = countsRef.current;
    if (
      prev.profit === result.profit &&
      prev.loss === result.loss &&
      prev.stopAboveEntry === result.stopAboveEntry
    ) {
      return prev;
    }
    countsRef.current = result;
    return result;
  }, [trades, getQuote, quoteRevision, displayCurrency]);

  return (
    <RowColorLegend
      counts={counts}
      highlightedCategory={highlightedCategory}
      onCategoryHover={onCategoryHover}
    />
  );
});

function LiveTargetStopCell({
  trade,
  displayCurrency,
  quotesLoading,
  compact = false,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
  quotesLoading: boolean;
  compact?: boolean;
}) {
  const quote = useTradeQuote(trade, displayCurrency);
  const isActive = (trade.status ?? "Closed") === "Active";
  const currentPrice = isActive
    ? (quote?.price ?? null)
    : trade.exitPrice > 0
      ? trade.exitPrice
      : null;

  return (
    <TargetStopProgressBar
      trade={trade}
      currentPrice={currentPrice}
      loading={isActive && quotesLoading && currentPrice == null}
      compact={compact}
    />
  );
}

function liveTargetStopCellPropsEqual(
  prev: {
    trade: JournalTrade;
    displayCurrency: CurrencyCode;
    quotesLoading: boolean;
    compact?: boolean;
  },
  next: {
    trade: JournalTrade;
    displayCurrency: CurrencyCode;
    quotesLoading: boolean;
    compact?: boolean;
  }
) {
  if (prev.displayCurrency !== next.displayCurrency) return false;
  if (prev.quotesLoading !== next.quotesLoading) return false;
  if (prev.compact !== next.compact) return false;
  return tradeQuoteDisplayFieldsEqual(prev.trade, next.trade);
}

const MemoLiveTargetStopCell = memo(LiveTargetStopCell, liveTargetStopCellPropsEqual);

function LiveCompactTradeCard({
  trade,
  displayCurrency,
  expanded,
  quotesLoading,
  earnings,
  earningsLoading,
  portfolioPct,
  onToggleExpand,
  onEdit,
  onDuplicate,
  onDelete,
  onPartialExit,
  touchFriendly,
  highlightedRowCategory,
  onExitAtMarket,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
  expanded: boolean;
  quotesLoading: boolean;
  earnings: EarningsDateInfo | null;
  earningsLoading: boolean;
  portfolioPct: number | null;
  onToggleExpand: (rowId: string) => void;
  onEdit: (t: JournalTrade) => void;
  onDuplicate: (t: JournalTrade) => void;
  onDelete: (ids: string[]) => void;
  onPartialExit?: (t: JournalTrade) => void;
  touchFriendly: boolean;
  highlightedRowCategory: RowAccentCategory | null;
  onExitAtMarket?: (trade: JournalTrade) => void;
}) {
  const quote = useTradeQuote(trade, displayCurrency);
  const pnlDisplay = resolveTradePnlDisplay(trade, quote, displayCurrency);
  const rowCategory = resolveRowAccentCategory(trade, pnlDisplay.pnl);
  const dailyInput = toActivePositionPnlInput(trade);
  const dailyPnl =
    dailyInput && quote?.price
      ? computeTradeDailyPnlFromQuote(
          dailyInput,
          {
            price: quote.price,
            changePercent: quote.changePercent,
          },
          displayCurrency
        )
      : null;
  const isActive = (trade.status ?? "Closed") === "Active";

  return (
    <li>
      <div
        className={cn(
          compactRowAccentClass(trade, pnlDisplay.pnl),
          "transition-[opacity,background-color,filter] duration-150",
          rowLegendHighlightClass(rowCategory, highlightedRowCategory)
        )}
      >
        <div className="flex items-start gap-2 px-3 py-3 sm:px-4 sm:py-4">
          <button
            type="button"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/70 hover:text-foreground sm:mt-0.5"
            aria-expanded={expanded}
            aria-label={expanded ? "Hide row details" : "Show row details"}
            onClick={() => onToggleExpand(trade.id)}
          >
            <ChevronRight
              className={cn(
                "size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
                expanded && "rotate-90"
              )}
            />
          </button>
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            onClick={() => onToggleExpand(trade.id)}
          >
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <span
                  className={cn(
                    "text-[15px] font-bold tracking-tight sm:text-base",
                    NUMERIC_CLASS
                  )}
                >
                  {trade.ticker}
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground sm:mt-1 sm:text-xs">
                  {format(new Date(trade.entryDate), "MMM d, yyyy")} · Qty{" "}
                  {trade.quantity}
                </p>
              </div>
              <div
                className={cn(
                  "shrink-0 text-right text-sm font-bold leading-tight",
                  NUMERIC_CLASS,
                  pnlDisplay.pnl >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
                )}
              >
                <AnimatedCurrency
                  value={pnlDisplay.pnl}
                  currency={pnlDisplay.currency}
                  roll={false}
                />
                {dailyPnl != null ? (
                  <p
                    className={cn(
                      "mt-0.5 text-[10px] font-semibold leading-none sm:text-[11px]",
                      dailyPnl >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    Daily{" "}
                    <AnimatedCurrency
                      value={dailyPnl}
                      currency={quoteDisplayCurrency(quote, displayCurrency)}
                      roll={false}
                    />
                  </p>
                ) : null}
              </div>
            </div>
          </button>
        </div>

        <div className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
          <div className="space-y-3 rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Entry / Exit
                </p>
                <div className="mt-1 text-left [&_span]:text-left">
                  <EntryExitValue
                    entry={trade.entryPrice}
                    exit={trade.exitPrice}
                    isActive={isActive}
                  />
                </div>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Market
                </p>
                <div className="mt-1 flex justify-end">
                  <LivePrice
                    trade={trade}
                    loading={isActive && quotesLoading && quote == null}
                    currency={quoteDisplayCurrency(quote, displayCurrency)}
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <p className="mb-1.5 w-full max-w-[13rem] text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Target / Stop
              </p>
              <MemoLiveTargetStopCell
                trade={trade}
                displayCurrency={displayCurrency}
                quotesLoading={quotesLoading}
                compact
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground sm:text-xs">
              Hold{" "}
              <MemoTradeHoldTime trade={trade} />
              {isActive ? " · live" : ""}
            </span>
            <TradeActions
              trade={trade}
              onEdit={onEdit}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onPartialExit={onPartialExit}
              displayCurrency={displayCurrency}
              compact
              onExitAtMarket={onExitAtMarket}
              touchFriendly={touchFriendly}
            />
          </div>
        </div>

        <JournalRowAccordionPanel open={expanded} className="px-3 py-3 sm:px-4">
          <RowAccordionDetails
            trade={trade}
            quote={quote}
            displayCurrency={displayCurrency}
            earnings={earnings}
            earningsLoading={earningsLoading}
            portfolioPct={portfolioPct}
          />
        </JournalRowAccordionPanel>
      </div>
    </li>
  );
}

const MemoLiveCompactTradeCard = memo(
  LiveCompactTradeCard,
  (prev, next) =>
    prev.expanded === next.expanded &&
    prev.quotesLoading === next.quotesLoading &&
    prev.earningsLoading === next.earningsLoading &&
    prev.portfolioPct === next.portfolioPct &&
    prev.touchFriendly === next.touchFriendly &&
    prev.highlightedRowCategory === next.highlightedRowCategory &&
    prev.displayCurrency === next.displayCurrency &&
    prev.onToggleExpand === next.onToggleExpand &&
    prev.onEdit === next.onEdit &&
    prev.onDuplicate === next.onDuplicate &&
    prev.onDelete === next.onDelete &&
    prev.onPartialExit === next.onPartialExit &&
    prev.onExitAtMarket === next.onExitAtMarket &&
    prev.earnings?.nextEarningsDate === next.earnings?.nextEarningsDate &&
    tradeQuoteDisplayFieldsEqual(prev.trade, next.trade)
);

function LiveDesktopTradeRow({
  row,
  rowId,
  rowIndex,
  expanded,
  displayCurrency,
  onToggleExpand,
  earnings,
  earningsLoading,
  portfolioPct,
  highlightedRowCategory,
}: {
  row: ReturnType<
    ReturnType<typeof useReactTable<JournalTrade>>["getRowModel"]
  >["rows"][number];
  rowId: string;
  rowIndex: number;
  expanded: boolean;
  displayCurrency: CurrencyCode;
  onToggleExpand: (rowId: string) => void;
  earnings: EarningsDateInfo | null;
  earningsLoading: boolean;
  portfolioPct: number | null;
  highlightedRowCategory: RowAccentCategory | null;
}) {
  const quote = useTradeQuote(row.original, displayCurrency);
  const livePnl = resolveTradePnlDisplay(
    row.original,
    quote,
    displayCurrency
  ).pnl;
  const rowCategory = resolveRowAccentCategory(row.original, livePnl);
  const visibleCellCount = row.getVisibleCells().length;

  return (
    <Fragment>
      <tr
        className={cn(
          "group cursor-pointer border-b text-center transition-[opacity,background-color,filter] duration-150",
          rowIndex % 2 === 1 && "bg-muted/[0.14]",
          expanded ? "bg-muted/25" : "hover:bg-muted/20",
          "border-border/50",
          rowAccentClass(row.original, livePnl),
          rowLegendHighlightClass(rowCategory, highlightedRowCategory)
        )}
        onClick={() => onToggleExpand(rowId)}
      >
        {row.getVisibleCells().map((cell) => (
          <td key={cell.id} className={journalCellClass(cell.column.id)}>
            <div
              className={cn(
                CELL_CENTER,
                cell.column.id === "expand" && "w-7"
              )}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </div>
          </td>
        ))}
      </tr>
      <tr className="border-0">
        <td colSpan={visibleCellCount} className="p-0 align-top">
          <JournalRowAccordionPanel open={expanded} className="px-4 py-3">
            <RowAccordionDetails
              trade={row.original}
              quote={quote}
              displayCurrency={displayCurrency}
              earnings={earnings}
              earningsLoading={earningsLoading}
              portfolioPct={portfolioPct}
            />
          </JournalRowAccordionPanel>
        </td>
      </tr>
    </Fragment>
  );
}

const MemoLiveDesktopTradeRow = memo(LiveDesktopTradeRow, (prev, next) => {
  if (prev.rowId !== next.rowId) return false;
  if (prev.rowIndex !== next.rowIndex) return false;
  if (prev.expanded !== next.expanded) return false;
  if (prev.displayCurrency !== next.displayCurrency) return false;
  if (prev.onToggleExpand !== next.onToggleExpand) return false;
  if (prev.earningsLoading !== next.earningsLoading) return false;
  if (prev.portfolioPct !== next.portfolioPct) return false;
  if (prev.highlightedRowCategory !== next.highlightedRowCategory) return false;
  if (prev.earnings?.nextEarningsDate !== next.earnings?.nextEarningsDate) return false;
  return tradeQuoteDisplayFieldsEqual(prev.row.original, next.row.original);
});

const RowColorLegend = memo(function RowColorLegend({
  counts,
  highlightedCategory,
  onCategoryHover,
}: {
  counts: { profit: number; loss: number; stopAboveEntry: number };
  highlightedCategory: RowAccentCategory | null;
  onCategoryHover: (category: RowAccentCategory | null) => void;
}) {
  const items = [
    {
      key: "profit" as const,
      label: "In profit",
      labelShort: "Profit",
      count: counts.profit,
      accent: "bg-emerald-500",
      countClass: "text-emerald-700 dark:text-emerald-400",
    },
    {
      key: "loss" as const,
      label: "In loss",
      labelShort: "Loss",
      count: counts.loss,
      accent: "bg-rose-500",
      countClass: "text-rose-700 dark:text-rose-400",
    },
    {
      key: "stopAboveEntry" as const,
      label: "Stoploss above entry",
      labelShort: "SL > entry",
      count: counts.stopAboveEntry,
      accent: "bg-sky-600 dark:bg-sky-400",
      countClass: "text-sky-700 dark:text-sky-400",
    },
  ] as const;

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="list"
      aria-label="Row color legend"
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="listitem"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 py-1 pl-2 pr-2.5 text-xs transition-colors",
            item.count > 0 ? "cursor-pointer hover:bg-muted/50" : "opacity-60",
            highlightedCategory === item.key &&
              "border-foreground/20 bg-muted/70 ring-1 ring-foreground/10"
          )}
          onMouseEnter={() => {
            if (item.count > 0) onCategoryHover(item.key);
          }}
          onMouseLeave={() => onCategoryHover(null)}
          onFocus={() => {
            if (item.count > 0) onCategoryHover(item.key);
          }}
          onBlur={() => onCategoryHover(null)}
          disabled={item.count === 0}
          aria-label={`${item.label}: ${item.count}`}
        >
          <span
            className={cn("size-1.5 shrink-0 rounded-full", item.accent)}
            aria-hidden
          />
          <span className="font-medium text-muted-foreground">
            <span className="sm:hidden">{item.labelShort}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </span>
          <span
            className={cn(
              "font-semibold tabular-nums",
              NUMERIC_CLASS,
              item.countClass
            )}
          >
            {item.count}
          </span>
        </button>
      ))}
    </div>
  );
});

function JournalRowAccordionPanel({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
      )}
      aria-hidden={!open}
    >
      <div className="min-h-0 overflow-hidden">
        {className ? <div className={className}>{children}</div> : children}
      </div>
    </div>
  );
}

function hasDistinctLevel(price: number, entry: number): boolean {
  return price > 0 && Math.abs(price - entry) / entry > 0.000_01;
}

function pctChangeFromEntry(entryPrice: number, levelPrice: number): string {
  const pct = ((levelPrice - entryPrice) / entryPrice) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `(${sign}${pct.toFixed(1)}%)`;
}

function ProfitTargetStopLossValue({ trade }: { trade: JournalTrade }) {
  const { profitTarget, stopLoss, entryPrice } = trade;
  const hasTarget = hasDistinctLevel(profitTarget, entryPrice);
  const hasStop = hasDistinctLevel(stopLoss, entryPrice);

  if (!hasTarget && !hasStop) {
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">
        —
      </span>
    );
  }

  return (
    <span
      className={cn(
        "mx-auto block w-full whitespace-nowrap text-center text-sm font-medium",
        NUMERIC_CLASS
      )}
    >
      <span className="text-emerald-700 dark:text-emerald-400">
        {hasTarget ? (
          <>
            {formatCompactPrice(profitTarget)}
            <span className="ml-0.5 text-[11px] font-medium">
              {pctChangeFromEntry(entryPrice, profitTarget)}
            </span>
          </>
        ) : (
          "—"
        )}
      </span>
      <span className="px-0.5 text-muted-foreground">/</span>
      <span className="text-rose-700 dark:text-rose-400">
        {hasStop ? (
          <>
            {formatCompactPrice(stopLoss)}
            <span className="ml-0.5 text-[11px] font-medium">
              {pctChangeFromEntry(entryPrice, stopLoss)}
            </span>
          </>
        ) : (
          "—"
        )}
      </span>
    </span>
  );
}

function MaxProfitLossValue({
  trade,
  displayCurrency,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
}) {
  const { maxProfit, maxLoss, currency } = resolveMaxProfitLossDisplay(
    trade,
    null,
    displayCurrency
  );

  if (maxProfit == null && maxLoss == null) {
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">
        —
      </span>
    );
  }

  return (
    <span
      className={cn(
        "mx-auto block w-full whitespace-nowrap text-center text-sm font-medium",
        NUMERIC_CLASS
      )}
    >
      <span className="text-emerald-700 dark:text-emerald-400">
        {maxProfit != null ? formatSignedMoney(maxProfit, currency) : "—"}
      </span>
      <span className="px-0.5 text-muted-foreground">/</span>
      <span
        className={cn(
          maxLoss != null && maxLoss >= 0
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-rose-700 dark:text-rose-400"
        )}
      >
        {maxLoss != null ? formatSignedMoney(maxLoss, currency) : "—"}
      </span>
    </span>
  );
}

function TradeStatusBadge({ trade }: { trade: JournalTrade }) {
  const status = trade.status ?? "Closed";
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-medium",
        status === "Active" ? tradeBadgeActive : tradeBadgeNeutral
      )}
    >
      {status}
    </Badge>
  );
}

function TradeOutcomeBadge({
  trade,
  displayCurrency,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
}) {
  const quote = useTradeQuote(trade, displayCurrency);
  const { pnl: livePnl } = resolveTradePnlDisplay(trade, quote, displayCurrency);
  const isActive = (trade.status ?? "Closed") === "Active";
  const outcome = isActive ? outcomeFromPnl(livePnl) : trade.outcome;
  const label = displayTradeOutcome(trade, { livePnl });

  return (
    <Badge
      variant="outline"
      className={cn("font-medium", outcomeBadgeClass(outcome))}
    >
      {label}
    </Badge>
  );
}

const MemoTradeOutcomeBadge = memo(
  TradeOutcomeBadge,
  (prev, next) =>
    prev.displayCurrency === next.displayCurrency &&
    tradeQuoteDisplayFieldsEqual(prev.trade, next.trade)
);

function AccordionDetailCell({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
        {label}
      </p>
      <div className="mt-1.5 flex min-h-[1.5rem] w-full items-center justify-center text-sm leading-snug">
        {children}
      </div>
    </div>
  );
}

function AccordionLevelPair({
  topLabel,
  topValue,
  topClass,
  bottomLabel,
  bottomValue,
  bottomClass,
}: {
  topLabel: string;
  topValue: ReactNode;
  topClass?: string;
  bottomLabel: string;
  bottomValue: ReactNode;
  bottomClass?: string;
}) {
  return (
    <div className="flex w-full flex-col items-center gap-1">
      <div className="flex items-baseline justify-center gap-1.5">
        <span className="text-[10px] font-medium text-muted-foreground">
          {topLabel}
        </span>
        <span className={cn("text-sm font-medium", NUMERIC_CLASS, topClass)}>
          {topValue}
        </span>
      </div>
      <div className="flex items-baseline justify-center gap-1.5">
        <span className="text-[10px] font-medium text-muted-foreground">
          {bottomLabel}
        </span>
        <span className={cn("text-sm font-medium", NUMERIC_CLASS, bottomClass)}>
          {bottomValue}
        </span>
      </div>
    </div>
  );
}

function AccordionProfitTargetStopLoss({ trade }: { trade: JournalTrade }) {
  const { profitTarget, stopLoss, entryPrice } = trade;
  const hasTarget = hasDistinctLevel(profitTarget, entryPrice);
  const hasStop = hasDistinctLevel(stopLoss, entryPrice);

  if (!hasTarget && !hasStop) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <AccordionLevelPair
      topLabel="Target"
      topValue={
        hasTarget ? (
          <>
            {formatCompactPrice(profitTarget)}
            <span className="ml-0.5 text-[11px] font-medium opacity-80">
              {pctChangeFromEntry(entryPrice, profitTarget)}
            </span>
          </>
        ) : (
          "—"
        )
      }
      topClass="text-emerald-700 dark:text-emerald-400"
      bottomLabel="Stop"
      bottomValue={
        hasStop ? (
          <>
            {formatCompactPrice(stopLoss)}
            <span className="ml-0.5 text-[11px] font-medium opacity-80">
              {pctChangeFromEntry(entryPrice, stopLoss)}
            </span>
          </>
        ) : (
          "—"
        )
      }
      bottomClass="text-rose-700 dark:text-rose-400"
    />
  );
}

function AccordionMaxProfitLoss({
  trade,
  displayCurrency,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
}) {
  const { maxProfit, maxLoss, currency } = resolveMaxProfitLossDisplay(
    trade,
    null,
    displayCurrency
  );

  if (maxProfit == null && maxLoss == null) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <AccordionLevelPair
      topLabel="Max win"
      topValue={
        maxProfit != null ? formatSignedMoney(maxProfit, currency) : "—"
      }
      topClass="text-emerald-700 dark:text-emerald-400"
      bottomLabel="Max loss"
      bottomValue={
        maxLoss != null ? formatSignedMoney(maxLoss, currency) : "—"
      }
      bottomClass={
        maxLoss != null && maxLoss >= 0
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-rose-700 dark:text-rose-400"
      }
    />
  );
}

function NextEarningsDateValue({
  trade,
  earnings,
  loading,
}: {
  trade: JournalTrade;
  earnings: EarningsDateInfo | null;
  loading: boolean;
}) {
  if (trade.assetClass !== "Equities") {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  if (loading && !earnings) {
    return <span className="text-xs text-muted-foreground">Loading…</span>;
  }

  if (!earnings?.nextEarningsDate) {
    return <span className="text-sm text-muted-foreground">Not scheduled</span>;
  }

  const displayDate = parseEarningsDisplayDate(earnings.nextEarningsDate);
  if (!displayDate) {
    return <span className="text-sm text-muted-foreground">Not scheduled</span>;
  }

  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={cn("text-sm font-medium", NUMERIC_CLASS)}>
        {format(displayDate, "MMM d, yyyy")}
      </span>
      {earnings.isEstimate ? (
        <span className="text-[10px] text-muted-foreground">Estimated</span>
      ) : null}
    </div>
  );
}

function PortfolioWeightValue({
  trade,
  portfolioPct,
}: {
  trade: JournalTrade;
  portfolioPct: number | null;
}) {
  if ((trade.status ?? "Closed") !== "Active" || portfolioPct == null) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <span className={cn("text-sm font-medium", NUMERIC_CLASS)}>
      <AnimatedPercent value={portfolioPct} decimals={1} signed={false} roll={false} />
    </span>
  );
}

function RowAccordionDetails({
  trade,
  quote,
  displayCurrency,
  earnings,
  earningsLoading,
  portfolioPct,
}: {
  trade: JournalTrade;
  quote: ClientMarketQuote | null;
  displayCurrency: CurrencyCode;
  earnings: EarningsDateInfo | null;
  earningsLoading: boolean;
  portfolioPct: number | null;
}) {
  return (
    <div
      className="min-w-0"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-6">
        <AccordionDetailCell label="Status">
          <TradeStatusBadge trade={trade} />
        </AccordionDetailCell>
        <AccordionDetailCell label="Outcome">
          <TradeOutcomeBadge
            trade={trade}
            displayCurrency={displayCurrency}
          />
        </AccordionDetailCell>
        <AccordionDetailCell label="Levels">
          <AccordionProfitTargetStopLoss trade={trade} />
        </AccordionDetailCell>
        <AccordionDetailCell label="Risk">
          <AccordionMaxProfitLoss
            trade={trade}
            displayCurrency={displayCurrency}
          />
        </AccordionDetailCell>
        <AccordionDetailCell label="% of portfolio">
          <PortfolioWeightValue trade={trade} portfolioPct={portfolioPct} />
        </AccordionDetailCell>
        <AccordionDetailCell label="Next earnings">
          <NextEarningsDateValue
            trade={trade}
            earnings={earnings}
            loading={earningsLoading}
          />
        </AccordionDetailCell>
      </div>
    </div>
  );
}

function TradePnlCell({
  trade,
  displayCurrency,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
}) {
  const quote = useTradeQuote(trade, displayCurrency);
  const { pnl, roi, currency } = resolveTradePnlDisplay(
    trade,
    quote,
    displayCurrency
  );

  return (
    <div
      className={cn(
        "inline-flex items-baseline justify-center gap-x-1 whitespace-nowrap text-sm font-semibold leading-none",
        pnl >= 0
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-rose-700 dark:text-rose-400"
      )}
    >
      <AnimatedCurrency value={pnl} currency={currency} roll={false} />
      <span className="text-[11px] font-medium leading-none opacity-80">
        (<AnimatedPercent value={roi} decimals={2} className="text-[11px]" roll={false} />)
      </span>
    </div>
  );
}

const MemoTradePnlCell = memo(
  TradePnlCell,
  (prev, next) =>
    prev.displayCurrency === next.displayCurrency &&
    tradeQuoteDisplayFieldsEqual(prev.trade, next.trade)
);

function DailyPnlCell({
  trade,
  displayCurrency,
  loading,
}: {
  trade: JournalTrade;
  displayCurrency: CurrencyCode;
  loading: boolean;
}) {
  const isActive = (trade.status ?? "Closed") === "Active";
  const quote = useTradeQuote(trade, displayCurrency);

  if (!isActive) {
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">
        —
      </span>
    );
  }

  const input = toActivePositionPnlInput(trade);
  const daily =
    input && quote?.price
      ? computeTradeDailyPnlFromQuote(
          input,
          { price: quote.price, changePercent: quote.changePercent },
          displayCurrency
        )
      : null;

  if (daily == null) {
    if (loading && quote == null) {
      return (
        <span className="mx-auto inline-block h-4 w-14 animate-pulse rounded bg-muted" />
      );
    }
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">
        —
      </span>
    );
  }

  const currency = quoteDisplayCurrency(quote, displayCurrency);

  return (
    <p
      className={cn(
        "inline-flex items-baseline justify-center whitespace-nowrap text-center text-sm font-semibold leading-none",
        daily >= 0
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-rose-700 dark:text-rose-400"
      )}
    >
      <AnimatedCurrency value={daily} currency={currency} roll={false} />
    </p>
  );
}

const MemoDailyPnlCell = memo(DailyPnlCell, (prev, next) => {
  if (prev.displayCurrency !== next.displayCurrency) return false;
  if (prev.loading !== next.loading) return false;
  return tradeQuoteDisplayFieldsEqual(prev.trade, next.trade);
});

function quoteDisplayCurrency(
  quote: ClientMarketQuote | null,
  fallback: CurrencyCode
): CurrencyCode {
  return quote?.currency ?? fallback;
}

function LivePrice({
  trade,
  loading,
  currency,
}: {
  trade: JournalTrade;
  loading: boolean;
  currency: CurrencyCode;
}) {
  const quote = useTradeQuote(trade, currency);
  const prevPriceRef = useRef<number | null>(null);
  const [priceFlash, setPriceFlash] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const price = quote?.price;
    if (price == null || !Number.isFinite(price)) return;

    const prev = prevPriceRef.current;
    if (prev !== null && prev !== price) {
      setPriceFlash(price > prev ? "up" : "down");
      const id = window.setTimeout(() => setPriceFlash(null), 1000);
      prevPriceRef.current = price;
      return () => window.clearTimeout(id);
    }
    prevPriceRef.current = price;
  }, [quote?.price]);

  if (trade.assetClass === "Options") {
    return (
      <span className="block text-center text-muted-foreground">—</span>
    );
  }

  if (!quote && loading) {
    return (
      <span className="mx-auto inline-block h-4 w-16 animate-pulse rounded bg-muted" />
    );
  }

  if (!quote?.price) {
    return (
      <span className="block text-center text-muted-foreground">—</span>
    );
  }

  const displayCurrency = quoteDisplayCurrency(quote, currency);
  const change = quote.changePercent;
  const changeUp = change !== null && change > 0;
  const changeDown = change !== null && change < 0;
  const isLive =
    quote.isLive === true ||
    quote.changePercent !== null ||
    (quote.timestamp !== null && quote.timestamp > 0);

  return (
    <div className={cn("text-center", NUMERIC_CLASS)}>
      <p
        className={cn(
          "inline-flex items-center justify-center gap-0.5 font-semibold tabular-nums transition-colors duration-200",
          priceFlash === "up" && "text-emerald-600 dark:text-emerald-400",
          priceFlash === "down" && "text-rose-600 dark:text-rose-400",
          !priceFlash && "text-foreground"
        )}
      >
        {priceFlash === "up" ? (
          <ArrowUp className="size-3 shrink-0" aria-hidden />
        ) : priceFlash === "down" ? (
          <ArrowDown className="size-3 shrink-0" aria-hidden />
        ) : null}
        <AnimatedNumber
          value={quote.price}
          format={(amount) => formatMarketPrice(amount, displayCurrency)}
          roll={false}
        />
      </p>
      <div className="mt-0.5 flex items-center justify-center gap-1.5">
        {change !== null ? (
          <AnimatedPercent
            value={change}
            decimals={2}
            roll={false}
            className={cn(
              "text-[11px] font-medium",
              changeUp && "text-emerald-700 dark:text-emerald-400",
              changeDown && "text-rose-700 dark:text-rose-400",
              !changeUp && !changeDown && "text-muted-foreground"
            )}
          />
        ) : null}
        {change !== null && isLive ? (
          <span className="text-[10px] text-muted-foreground/60" aria-hidden>
            ·
          </span>
        ) : null}
        {isLive ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
            </span>
            Live
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground">Last close</span>
        )}
      </div>
    </div>
  );
}

function LivePriceInline({
  trade,
  loading,
  currency,
}: {
  trade: JournalTrade;
  loading: boolean;
  currency: CurrencyCode;
}) {
  const quote = useTradeQuote(trade, currency);
  if (trade.assetClass === "Options") {
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">—</span>
    );
  }

  if (!quote && loading) {
    return (
      <span className="mx-auto block h-4 w-16 animate-pulse rounded bg-muted" />
    );
  }

  if (!quote?.price) {
    return (
      <span className="block w-full text-center text-sm text-muted-foreground">—</span>
    );
  }

  const displayCurrency = quoteDisplayCurrency(quote, currency);
  const change = quote.changePercent;
  const changeUp = change !== null && change > 0;
  const changeDown = change !== null && change < 0;

  return (
    <div className={cn("w-full text-center leading-none", NUMERIC_CLASS)}>
      <span className="inline-flex items-baseline justify-center whitespace-nowrap text-sm font-semibold">
        <AnimatedNumber
          value={quote.price}
          format={(amount) => formatMarketPrice(amount, displayCurrency)}
          roll={false}
        />
        {change !== null ? (
          <span
            className={cn(
              "ml-1 text-[11px] font-medium",
              changeUp && "text-emerald-700 dark:text-emerald-400",
              changeDown && "text-rose-700 dark:text-rose-400",
              !changeUp && !changeDown && "text-muted-foreground"
            )}
          >
            (<AnimatedPercent value={change} decimals={2} roll={false} />)
          </span>
        ) : null}
      </span>
    </div>
  );
}

function formatCompactPrice(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) {
    return String(Math.round(rounded));
  }
  return rounded.toFixed(2);
}

const MemoLivePriceInline = memo(
  LivePriceInline,
  (prev, next) =>
    prev.loading === next.loading &&
    prev.currency === next.currency &&
    tradeQuoteDisplayFieldsEqual(prev.trade, next.trade)
);

function EntryExitValue({
  entry,
  exit,
  isActive,
}: {
  entry: number;
  exit: number;
  isActive?: boolean;
}) {
  const exitPart =
    isActive || exit <= 0 ? "0" : formatCompactPrice(exit);
  return (
    <span
      className={cn(
        "block w-full text-center text-sm font-medium text-foreground",
        NUMERIC_CLASS
      )}
    >
      {formatCompactPrice(entry)}/{exitPart}
    </span>
  );
}

function TradeActions({
  trade,
  onEdit,
  onDuplicate,
  onDelete,
  onPartialExit,
  onExitAtMarket,
  displayCurrency = DEFAULT_CURRENCY,
  className,
  compact = false,
  touchFriendly = false,
}: {
  trade: JournalTrade;
  onEdit: (t: JournalTrade) => void;
  onDuplicate: (t: JournalTrade) => void;
  onDelete: (ids: string[]) => void;
  onPartialExit?: (t: JournalTrade) => void;
  onExitAtMarket?: (trade: JournalTrade) => void;
  displayCurrency?: CurrencyCode;
  className?: string;
  compact?: boolean;
  touchFriendly?: boolean;
}) {
  const quote = useTradeQuote(trade, displayCurrency);
  const actionSize = touchFriendly ? "icon" : compact ? "icon" : "icon-sm";
  const actionButtonClass = touchFriendly ? "size-9" : undefined;
  const isActive = (trade.status ?? "Closed") === "Active";

  const exitAtMarket = () => {
    const price = quote?.price;
    if (price == null || !(price > 0)) {
      toast.error(`No live price for ${trade.ticker} yet`);
      return;
    }
    try {
      const { closedLot } = applyPartialExit(trade, {
        exitPrice: Math.round(price * 100) / 100,
        quantity: trade.quantity,
        exitDate: formatDateTimeFieldValue(new Date()),
      });
      onExitAtMarket?.(closedLot);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't exit this trade");
    }
  };

  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-border/60 bg-background/80 p-0.5",
        className
      )}
      onClick={(e) => e.stopPropagation()}
    >
      {isActive && onExitAtMarket ? (
        <Button
          type="button"
          variant="ghost"
          size={actionSize}
          className={cn(actionButtonClass, "rounded-md text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-400")}
          title="Exit at current price"
          aria-label="Exit at current price"
          onClick={exitAtMarket}
        >
          <LogOut className="size-4" />
        </Button>
      ) : null}
      {isActive && onPartialExit ? (
        <Button
          type="button"
          variant="ghost"
          size={actionSize}
          className={cn(actionButtonClass, "rounded-md")}
          title="Partial exit"
          aria-label="Partial exit"
          onClick={() => onPartialExit(trade)}
        >
          <Split className="size-4" />
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size={actionSize}
        className={cn(actionButtonClass, "rounded-md")}
        title="Open TradingView chart (daily)"
        aria-label="Open TradingView chart"
        onClick={() => openTradingViewDailyChart(trade, displayCurrency)}
      >
        <LineChart className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={actionSize}
        className={cn(actionButtonClass, "rounded-md")}
        title="Edit trade"
        aria-label="Edit trade"
        onClick={() => onEdit(trade)}
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={actionSize}
        className={cn(actionButtonClass, "rounded-md")}
        title="Duplicate trade"
        aria-label="Duplicate trade"
        onClick={() => onDuplicate(trade)}
      >
        <Copy className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={actionSize}
        title="Delete trade"
        aria-label="Delete trade"
        className={cn(
          actionButtonClass,
          "rounded-md text-destructive hover:bg-destructive/10 hover:text-destructive"
        )}
        onClick={() => onDelete([trade.id])}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

interface JournalTableProps {
  trades: JournalTrade[];
  /** Section title in the card header. */
  title?: string;
  /** All trades in this section before header filters (for empty-state copy). */
  totalTradeCount?: number;
  /** Override display currency (e.g. journal market switcher). */
  displayCurrency?: CurrencyCode;
  onEdit: (trade: JournalTrade) => void;
  onDuplicate: (trade: JournalTrade) => void;
  onDelete: (ids: string[]) => void;
  /** Active trades only — opens partial exit flow. */
  onPartialExit?: (trade: JournalTrade) => void;
  /** Active trades only — closes the full position at the live price. */
  onExitAtMarket?: (trade: JournalTrade) => void;
  /** Show column visibility menu (default true). */
  showColumnsMenu?: boolean;
  /** Poll live quotes for active rows (default true). */
  enableLiveQuotes?: boolean;
  /** Collapse the card body until the header is opened. Starts closed. */
  collapsible?: boolean;
  /** Pre-fetched earnings lookup (avoids duplicate API calls when multiple tables mount). */
  getEarningsDate?: (trade: JournalTrade) => EarningsDateInfo | null;
  earningsLoading?: boolean;
}

type QuoteSlice = {
  getQuote: (trade: JournalTrade) => ClientMarketQuote | null;
  quotesLoading: boolean;
  quotesError: string | null;
  quotesDelayed: boolean;
  quotesSessionOpen: boolean;
};

type QuoteStatus = {
  quotesLoading: boolean;
  quotesError: string | null;
  quotesDelayed: boolean;
  quotesSessionOpen: boolean;
};

const STATIC_QUOTE_SLICE: QuoteSlice = {
  getQuote: () => null,
  quotesLoading: false,
  quotesError: null,
  quotesDelayed: true,
  quotesSessionOpen: false,
};

const STATIC_QUOTE_STATUS: QuoteStatus = {
  quotesLoading: false,
  quotesError: null,
  quotesDelayed: true,
  quotesSessionOpen: false,
};

function journalTableInnerPropsEqual(
  prev: JournalTableProps & { quoteSlice: QuoteSlice; quoteStatus: QuoteStatus },
  next: JournalTableProps & { quoteSlice: QuoteSlice; quoteStatus: QuoteStatus }
) {
  return (
    prev.trades === next.trades &&
    prev.title === next.title &&
    prev.totalTradeCount === next.totalTradeCount &&
    prev.displayCurrency === next.displayCurrency &&
    prev.onEdit === next.onEdit &&
    prev.onDuplicate === next.onDuplicate &&
    prev.onDelete === next.onDelete &&
    prev.onPartialExit === next.onPartialExit &&
    prev.onExitAtMarket === next.onExitAtMarket &&
    prev.showColumnsMenu === next.showColumnsMenu &&
    prev.enableLiveQuotes === next.enableLiveQuotes &&
    prev.collapsible === next.collapsible &&
    prev.getEarningsDate === next.getEarningsDate &&
    prev.earningsLoading === next.earningsLoading &&
    prev.quoteSlice === next.quoteSlice &&
    prev.quoteStatus === next.quoteStatus
  );
}

const JournalTableHeader = memo(function JournalTableHeader({
  title,
  totalRows,
  trades,
  displayCurrency,
  enableLiveQuotes,
  quoteStatus,
  staticRowLegendCounts,
  showColumnsMenu,
  isCompact,
  collapsible,
  expanded,
  onToggle,
  columnPrefs,
  onColumnPrefsChange,
  highlightedRowCategory,
  onCategoryHover,
}: {
  title: string;
  totalRows: number;
  trades: JournalTrade[];
  displayCurrency: CurrencyCode;
  enableLiveQuotes: boolean;
  quoteStatus: QuoteStatus;
  staticRowLegendCounts: {
    profit: number;
    loss: number;
    stopAboveEntry: number;
  } | null;
  showColumnsMenu: boolean;
  isCompact: boolean;
  collapsible: boolean;
  expanded: boolean;
  onToggle: () => void;
  columnPrefs: JournalColumnPrefs;
  onColumnPrefsChange: (prefs: JournalColumnPrefs) => void;
  highlightedRowCategory: RowAccentCategory | null;
  onCategoryHover: (category: RowAccentCategory | null) => void;
}) {
  const { quotesDelayed, quotesSessionOpen, quotesError } = quoteStatus;
  const hasActiveTrades = useMemo(
    () => trades.some((trade) => (trade.status ?? "Closed") === "Active"),
    [trades]
  );

  const legend =
    totalRows > 0 ? (
      enableLiveQuotes ? (
        <LiveRowColorLegend
          trades={trades}
          displayCurrency={displayCurrency}
          highlightedCategory={highlightedRowCategory}
          onCategoryHover={onCategoryHover}
        />
      ) : staticRowLegendCounts ? (
        <RowColorLegend
          counts={staticRowLegendCounts}
          highlightedCategory={highlightedRowCategory}
          onCategoryHover={onCategoryHover}
        />
      ) : null
    ) : null;

  return (
    <header
      className={cn(
        "flex flex-col gap-3 px-4 py-3.5 sm:px-5",
        expanded && "border-b border-border/70"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          {collapsible ? (
            <button
              type="button"
              className="inline-flex min-w-0 items-center gap-2 rounded-md text-left"
              aria-expanded={expanded}
              onClick={onToggle}
            >
              <ChevronRight
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                  expanded && "rotate-90"
                )}
              />
              <span className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                {title}
              </span>
              {totalRows > 0 ? (
                <span className="text-xs font-normal tabular-nums text-muted-foreground">
                  {totalRows} {totalRows === 1 ? "trade" : "trades"}
                </span>
              ) : null}
            </button>
          ) : (
            <>
              <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                {title}
              </h2>
              {totalRows > 0 ? (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {totalRows} {totalRows === 1 ? "trade" : "trades"}
                </span>
              ) : null}
            </>
          )}
          {quotesDelayed && quotesSessionOpen && !quotesError && totalRows > 0 ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />
              Delayed
            </span>
          ) : null}
          {!quotesError && hasActiveTrades && enableLiveQuotes ? (
            <>
              <span className="text-border/70" aria-hidden>
                ·
              </span>
              <MarketSessionTimer trades={trades} currency={displayCurrency} />
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {legend}
          {showColumnsMenu && !isCompact ? (
            <JournalColumnsMenu prefs={columnPrefs} onChange={onColumnPrefsChange} />
          ) : null}
        </div>
      </div>
      {quotesError ? (
        <p className="text-xs text-amber-700 dark:text-amber-400">{quotesError}</p>
      ) : null}
    </header>
  );
});

export function JournalTable(props: JournalTableProps) {
  if (props.enableLiveQuotes === false) {
    return (
      <MemoJournalTableInner
        {...props}
        enableLiveQuotes={false}
        quoteSlice={STATIC_QUOTE_SLICE}
        quoteStatus={STATIC_QUOTE_STATUS}
      />
    );
  }
  return <JournalTableLive {...props} />;
}

function JournalTableLive(props: JournalTableProps) {
  const sharedQuotes = useMarketQuotes();
  const sliceRef = useRef({
    getQuote: sharedQuotes.getQuote,
    quotesLoading: sharedQuotes.loading,
    quotesError: sharedQuotes.error,
    quotesDelayed: sharedQuotes.delayed,
    quotesSessionOpen: sharedQuotes.sessionOpen,
  });
  sliceRef.current = {
    getQuote: sharedQuotes.getQuote,
    quotesLoading: sharedQuotes.loading,
    quotesError: sharedQuotes.error,
    quotesDelayed: sharedQuotes.delayed,
    quotesSessionOpen: sharedQuotes.sessionOpen,
  };

  const quoteStatus = useMemo<QuoteStatus>(
    () => ({
      quotesLoading: sharedQuotes.loading,
      quotesError: sharedQuotes.error,
      quotesDelayed: sharedQuotes.delayed,
      quotesSessionOpen: sharedQuotes.sessionOpen,
    }),
    [
      sharedQuotes.loading,
      sharedQuotes.error,
      sharedQuotes.delayed,
      sharedQuotes.sessionOpen,
    ]
  );

  const quoteSlice = useMemo<QuoteSlice>(
    () => ({
      getQuote: (trade) => sliceRef.current.getQuote(trade),
      get quotesLoading() {
        return sliceRef.current.quotesLoading;
      },
      get quotesError() {
        return sliceRef.current.quotesError;
      },
      get quotesDelayed() {
        return sliceRef.current.quotesDelayed;
      },
      get quotesSessionOpen() {
        return sliceRef.current.quotesSessionOpen;
      },
    }),
    []
  );

  return (
    <MemoJournalTableInner
      {...props}
      enableLiveQuotes
      quoteSlice={quoteSlice}
      quoteStatus={quoteStatus}
    />
  );
}

const MemoJournalTableInner = memo(JournalTableInner, journalTableInnerPropsEqual);

function JournalTableInner({
  trades,
  title = "Trade Log",
  totalTradeCount,
  displayCurrency: displayCurrencyProp,
  onEdit,
  onDuplicate,
  onDelete,
  onPartialExit,
  onExitAtMarket,
  collapsible = false,
  showColumnsMenu = true,
  enableLiveQuotes = true,
  getEarningsDate: getEarningsDateProp,
  earningsLoading: earningsLoadingProp,
  quoteSlice,
  quoteStatus,
}: JournalTableProps & { quoteSlice: QuoteSlice; quoteStatus: QuoteStatus }) {
  const isCompact = useIsJournalCompact();
  const isMobile = useIsMobile();
  const userPageSizeRef = useRef<number | "all">(
    enableLiveQuotes ? "all" : DEFAULT_CLOSED_TABLE_PAGE_SIZE
  );
  const [sorting, setSorting] = useState<SortingState>([
    { id: "entryDate", desc: true },
  ]);
  const [sectionOpen, setSectionOpen] = useState(!collapsible);
  const isClosedTableRef = useRef(!enableLiveQuotes);
  isClosedTableRef.current = !enableLiveQuotes;
  const [pagination, setPagination] = useState<PaginationState>(() => ({
    pageIndex: 0,
    pageSize: enableLiveQuotes
      ? Math.max(trades.length, 1)
      : DEFAULT_CLOSED_TABLE_PAGE_SIZE,
  }));
  const [columnPrefs, setColumnPrefs] = useState<JournalColumnPrefs>(() =>
    loadJournalColumnPrefs()
  );
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(() => new Set());
  const [highlightedRowCategory, setHighlightedRowCategory] =
    useState<RowAccentCategory | null>(null);

  const { activeCurrency } = useJournalMarket();
  const displayCurrency = displayCurrencyProp ?? activeCurrency;

  const { getQuote, quotesLoading } = quoteSlice;

  const {
    getEarningsDate: getEarningsDateFromHook,
    loading: earningsLoadingFromHook,
  } = useEarningsDates(trades, displayCurrency, getEarningsDateProp == null);

  const getEarningsDate = getEarningsDateProp ?? getEarningsDateFromHook;
  const earningsLoading = earningsLoadingProp ?? earningsLoadingFromHook;

  const portfolioWeights = useMemo(
    () => computeActivePortfolioWeights(trades),
    [trades]
  );

  const onEditRef = useRef(onEdit);
  const onDuplicateRef = useRef(onDuplicate);
  const onDeleteRef = useRef(onDelete);
  const onPartialExitRef = useRef(onPartialExit);
  const holdNowRef = useRef(Date.now());
  const displayCurrencyRef = useRef(displayCurrency);
  const onExitAtMarketRef = useRef(onExitAtMarket);
  const getQuoteRef = useRef(getQuote);
  const quotesLoadingRef = useRef(quotesLoading);
  const expandedRowIdsRef = useRef(expandedRowIds);
  const portfolioWeightsRef = useRef(portfolioWeights);
  const enableLiveQuotesRef = useRef(enableLiveQuotes);

  onEditRef.current = onEdit;
  onDuplicateRef.current = onDuplicate;
  onDeleteRef.current = onDelete;
  onPartialExitRef.current = onPartialExit;
  displayCurrencyRef.current = displayCurrency;
  getQuoteRef.current = getQuote;
  onExitAtMarketRef.current = onExitAtMarket;
  displayCurrencyRef.current = displayCurrency;
  getQuoteRef.current = getQuote;
  quotesLoadingRef.current = quotesLoading;
  expandedRowIdsRef.current = expandedRowIds;
  portfolioWeightsRef.current = portfolioWeights;
  enableLiveQuotesRef.current = enableLiveQuotes;

  useEffect(
    () =>
      subscribeHoldTimeClock(() => {
        holdNowRef.current = Date.now();
      }),
    []
  );

  useEffect(() => {
    setPagination((prev) => {
      const pageSize =
        enableLiveQuotes && userPageSizeRef.current === "all"
          ? Math.max(trades.length, 1)
          : typeof userPageSizeRef.current === "number"
            ? userPageSizeRef.current
            : prev.pageSize;
      return { pageIndex: 0, pageSize };
    });
  }, [trades.length, enableLiveQuotes]);

  useEffect(() => {
    setColumnPrefs((prev) => {
      const order = sanitizeJournalColumnOrder(prev.order);
      if (order.every((id, i) => id === prev.order[i])) return prev;
      return { ...prev, order };
    });
  }, []);

  useEffect(() => {
    saveJournalColumnPrefs(columnPrefs);
  }, [columnPrefs]);

  const columnOrder = useMemo(() => {
    const middle = sanitizeJournalColumnOrder(columnPrefs.order).filter(
      (id) => id !== "expand"
    );
    return ["expand", ...middle];
  }, [columnPrefs.order]);

  const columnVisibility = useMemo(
    () => ({
      ...columnPrefs.visibility,
      expand: true,
      actions: true,
      status: false,
      outcome: false,
      targetStop: false,
      profitTargetStopLoss: false,
    }),
    [columnPrefs.visibility]
  );

  const toggleRowExpanded = useCallback((rowId: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }, []);

  const columns = useMemo<ColumnDef<JournalTrade>[]>(
    () => [
      {
        id: "expand",
        header: () => <span className="sr-only">Details</span>,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const expanded = expandedRowIdsRef.current.has(row.id);
          return (
            <button
              type="button"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              aria-expanded={expanded}
              aria-label={expanded ? "Hide row details" : "Show row details"}
              onClick={(e) => {
                e.stopPropagation();
                toggleRowExpanded(row.id);
              }}
            >
              <ChevronRight
                className={cn(
                  "size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
                  expanded && "rotate-90"
                )}
              />
            </button>
          );
        },
      },
      {
        accessorKey: "entryDate",
        sortingFn: (rowA, rowB) => {
          const left = isClosedTableRef.current
            ? rowA.original.exitDate || rowA.original.entryDate
            : rowA.original.entryDate;
          const right = isClosedTableRef.current
            ? rowB.original.exitDate || rowB.original.entryDate
            : rowB.original.entryDate;
          return new Date(left).getTime() - new Date(right).getTime();
        },
        header: ({ column }) => (
          <SortHeader label="Date" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => {
          const raw = isClosedTableRef.current
            ? row.original.exitDate || row.original.entryDate
            : row.original.entryDate;
          return (
            <span className="block w-full text-center text-sm font-medium text-foreground">
              {format(new Date(raw), "MMM d, yyyy")}
            </span>
          );
        },
      },
      {
        accessorKey: "ticker",
        header: ({ column }) => (
          <SortHeader label="Symbol" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => (
          <span
            className={cn(
              "block w-full text-center text-sm font-semibold tracking-wide text-foreground",
              NUMERIC_CLASS
            )}
          >
            {row.original.ticker}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: () => <StaticHeader label="Status" />,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <TradeStatusBadge trade={row.original} />
          </div>
        ),
      },
      {
        id: "outcome",
        header: () => <StaticHeader label="Outcome" />,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <MemoTradeOutcomeBadge
              trade={row.original}
              displayCurrency={displayCurrencyRef.current}
            />
          </div>
        ),
      },
      {
        id: "prices",
        header: () => <StaticHeader label="Entry / Exit" />,
        cell: ({ row }) => (
          <EntryExitValue
            entry={row.original.entryPrice}
            exit={row.original.exitPrice}
            isActive={(row.original.status ?? "Closed") === "Active"}
          />
        ),
      },
      {
        id: "currentPrice",
        header: () => <StaticHeader label="Market" />,
        enableSorting: false,
        cell: ({ row }) => {
          const isActive = (row.original.status ?? "Closed") === "Active";
          return (
            <MemoLivePriceInline
              trade={row.original}
              loading={isActive && quotesLoadingRef.current}
              currency={displayCurrencyRef.current}
            />
          );
        },
      },
      {
        accessorKey: "quantity",
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="Qty" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => (
          <span className={cn("block w-full text-center text-sm font-medium", NUMERIC_CLASS)}>
            {row.original.quantity}
          </span>
        ),
      },
      {
        id: "invested",
        accessorFn: (row) => row.entryPrice * row.quantity,
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="Invested" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => {
          const invested = row.original.entryPrice * row.original.quantity;
          const sharePct = portfolioWeightsRef.current.get(row.original.id) ?? null;

          return (
            <span
              className={cn(
                "inline-block whitespace-nowrap text-center text-sm font-medium",
                NUMERIC_CLASS
              )}
            >
              {formatMarketPrice(invested, displayCurrencyRef.current)}
              {sharePct != null ? (
                <span className="ml-1 text-[11px] font-medium text-muted-foreground">
                  (<AnimatedPercent value={sharePct} decimals={1} signed={false} roll={false} />)
                </span>
              ) : null}
            </span>
          );
        },
      },
      {
        id: "pnl",
        accessorFn: (row) =>
          resolveTradePnlDisplay(
            row,
            getQuoteRef.current(row),
            displayCurrencyRef.current
          ).pnl,
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="Net P&L" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => (
          <MemoTradePnlCell
            trade={row.original}
            displayCurrency={displayCurrencyRef.current}
          />
        ),
      },
      {
        id: "dailyPnl",
        accessorFn: (row) => {
          const input = toActivePositionPnlInput(row);
          if (!input) return Number.NEGATIVE_INFINITY;
          const quote = getQuoteRef.current(row);
          const daily = computeTradeDailyPnlFromQuote(
            input,
            quote?.price
              ? { price: quote.price, changePercent: quote.changePercent }
              : null,
            displayCurrencyRef.current
          );
          return daily ?? Number.NEGATIVE_INFINITY;
        },
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="Daily P/L" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => {
          const isActive = (row.original.status ?? "Closed") === "Active";
          return (
            <MemoDailyPnlCell
              trade={row.original}
              displayCurrency={displayCurrencyRef.current}
              loading={
                enableLiveQuotesRef.current &&
                isActive &&
                quotesLoadingRef.current
              }
            />
          );
        },
      },
      {
        id: "targetStop",
        accessorFn: (row) =>
          resolveMaxProfitLossDisplay(row, null, displayCurrencyRef.current).maxProfit ??
          Number.NEGATIVE_INFINITY,
        header: () => <StaticHeader label="Max profit / Max loss" />,
        enableSorting: false,
        cell: ({ row }) => (
          <MaxProfitLossValue
            trade={row.original}
            displayCurrency={displayCurrencyRef.current}
          />
        ),
      },
      {
        id: "profitTargetStopLoss",
        accessorFn: (row) => row.profitTarget,
        header: () => <StaticHeader label="Profit target / Stop loss" />,
        enableSorting: false,
        cell: ({ row }) => (
          <ProfitTargetStopLossValue trade={row.original} />
        ),
      },
      {
        id: "riskReward",
        accessorFn: (row) => {
          const rr = formatTradeRiskReward(row);
          if (!rr) return Number.NEGATIVE_INFINITY;
          const ratio = Number(rr.split(":")[1]);
          return Number.isFinite(ratio) ? ratio : Number.NEGATIVE_INFINITY;
        },
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="R:R" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => {
          const rr = formatTradeRiskReward(row.original);
          return (
            <span className={cn("block w-full text-center text-sm font-medium", NUMERIC_CLASS)}>
              {rr ?? "—"}
            </span>
          );
        },
      },
      {
        id: "targetStopProgress",
        header: () => <StaticHeader label="Target / Stop" />,
        enableSorting: false,
        cell: ({ row }) => (
          <MemoLiveTargetStopCell
            trade={row.original}
            displayCurrency={displayCurrencyRef.current}
            quotesLoading={quotesLoadingRef.current}
            compact
          />
        ),
      },
      {
        id: "holdTimeHours",
        accessorFn: (row) => resolveTradeHoldHours(row, holdNowRef.current),
        sortDescFirst: true,
        header: ({ column }) => (
          <SortHeader label="Hold" sorted={column.getIsSorted()} />
        ),
        cell: ({ row }) => (
          <MemoTradeHoldTime
            trade={row.original}
            className={cn(
              "block w-full text-center text-sm text-muted-foreground",
              NUMERIC_CLASS
            )}
            activeClassName="text-foreground"
          />
        ),
      },
      {
        id: "actions",
        header: () => <StaticHeader label="Actions" />,
        enableSorting: false,
        cell: ({ row }) => (
          <TradeActions
            trade={row.original}
            onEdit={onEditRef.current}
            onDuplicate={onDuplicateRef.current}
            onDelete={onDeleteRef.current}
            onPartialExit={onPartialExitRef.current}
            onExitAtMarket={onExitAtMarketRef.current}
          />
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: trades,
    columns,
    state: {
      sorting,
      columnOrder,
      columnVisibility,
      pagination,
    },
    enableSortingRemoval: true,
    onSortingChange: (updater) => {
      setSorting((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        return next.length === 0 ? [{ id: "entryDate", desc: true }] : next;
      });
    },
    onPaginationChange: setPagination,
    onColumnOrderChange: (updater) => {
      setColumnPrefs((prev) => {
        const nextOrder =
          typeof updater === "function"
            ? updater(sanitizeJournalColumnOrder(prev.order))
            : updater;
        return { ...prev, order: sanitizeJournalColumnOrder(nextOrder) };
      });
    },
    onColumnVisibilityChange: (updater) => {
      setColumnPrefs((prev) => {
        const current = { ...prev.visibility, actions: true };
        const nextVis =
          typeof updater === "function" ? updater(current) : updater;
        return {
          ...prev,
          visibility: {
            ...prev.visibility,
            ...nextVis,
            actions: true,
          },
        };
      });
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: (row) => row.id,
  });

  const pageCount = table.getPageCount();
  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const totalRows = trades.length;
  const pageRows = table.getRowModel().rows;
  const rowsSelectValue =
    userPageSizeRef.current === "all" ? "all" : String(pageSize);
  const staticRowLegendCounts = useMemo(() => {
    if (enableLiveQuotes) return null;
    const counts = { profit: 0, loss: 0, stopAboveEntry: 0 };
    for (const trade of trades) {
      const category = resolveRowAccentCategory(trade);
      if (category) counts[category] += 1;
    }
    return counts;
  }, [enableLiveQuotes, trades]);
  const rangeStart = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
  const rangeEnd = Math.min((pageIndex + 1) * pageSize, totalRows);
  const visibleColumns = table.getVisibleLeafColumns();
  const fixedColumnWidths = [
    EXPAND_COL_WIDTH,
    ...visibleColumns
      .map((col) => NARROW_COLUMN_WIDTHS[col.id])
      .filter(Boolean),
  ];
  const flexColumnCount = visibleColumns.filter(
    (col) => col.id !== "expand" && NARROW_COLUMN_WIDTHS[col.id] == null
  ).length;
  const equalColWidth =
    flexColumnCount > 0
      ? `calc((100% - ${fixedColumnWidths.join(" - ")}) / ${flexColumnCount})`
      : "100%";

  function columnWidth(columnId: string) {
    if (columnId === "expand") return EXPAND_COL_WIDTH;
    const narrow = NARROW_COLUMN_WIDTHS[columnId];
    if (narrow) return narrow;
    return equalColWidth;
  }

  const paginationBar = totalRows > 0 && (
    <div className="flex flex-col gap-2 border-t border-border/70 bg-muted/15 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-xs tabular-nums text-muted-foreground">
        <span className="font-medium text-foreground">
          {rangeStart}–{rangeEnd}
        </span>
        <span className="mx-1.5 text-border/80">·</span>
        {totalRows} {totalRows === 1 ? "trade" : "trades"}
      </p>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-md border border-border/60 bg-background/70 p-0.5">
          <span className="hidden pl-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:inline">
            Rows
          </span>
          <Select
            value={rowsSelectValue}
            onValueChange={(v) => {
              if (v == null || v === "") return;
              if (v === "all") {
                userPageSizeRef.current = "all";
                setPagination({
                  pageIndex: 0,
                  pageSize: Math.max(totalRows, 1),
                });
                return;
              }
              const nextSize = Number(v);
              if (!Number.isFinite(nextSize) || nextSize < 1) return;
              userPageSizeRef.current = nextSize;
              setPagination({ pageIndex: 0, pageSize: nextSize });
            }}
          >
            <SelectTrigger className="h-7 min-w-[3.75rem] border-0 bg-transparent text-xs font-medium shadow-none hover:bg-background/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="30">30</SelectItem>
              <SelectItem value="50">50</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center rounded-md border border-border/60 bg-background/70 p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("rounded-md disabled:opacity-35", isMobile && "size-9")}
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-[3.75rem] px-1 text-center text-[11px] font-medium tabular-nums text-foreground">
            {pageIndex + 1}
            <span className="text-muted-foreground"> / {pageCount || 1}</span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("rounded-md disabled:opacity-35", isMobile && "size-9")}
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            aria-label="Next page"
          >
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <section className={cn("cv-section", APP_CARD_SURFACE_CLASS)}>
      <JournalTableHeader
        title={title}
        totalRows={totalRows}
        trades={trades}
        displayCurrency={displayCurrency}
        enableLiveQuotes={enableLiveQuotes}
        quoteStatus={quoteStatus}
        staticRowLegendCounts={staticRowLegendCounts}
        showColumnsMenu={showColumnsMenu}
        isCompact={isCompact}
        collapsible={collapsible}
        expanded={sectionOpen}
        onToggle={() => setSectionOpen((open) => !open)}
        columnPrefs={columnPrefs}
        onColumnPrefsChange={setColumnPrefs}
        highlightedRowCategory={highlightedRowCategory}
        onCategoryHover={setHighlightedRowCategory}
      />

      {!sectionOpen ? null : totalRows === 0 ? (
        <div className="flex min-h-[10rem] items-center justify-center px-4 py-10 text-center text-sm text-muted-foreground">
          {(totalTradeCount ?? 0) > 0
            ? "No trades match your filters."
            : title.toLowerCase().includes("closed")
              ? "No closed trades yet. Set status to Closed when you exit a position."
              : "No active trades yet. Log a trade with status Active."}
        </div>
      ) : isCompact ? (
        <ul className="divide-y divide-border/80">
          {pageRows.map((row) => (
            <MemoLiveCompactTradeCard
              key={row.id}
              trade={row.original}
              displayCurrency={displayCurrency}
              expanded={expandedRowIds.has(row.id)}
              quotesLoading={quotesLoading}
              earnings={getEarningsDate(row.original)}
              earningsLoading={earningsLoading}
              portfolioPct={portfolioWeights.get(row.original.id) ?? null}
              onToggleExpand={toggleRowExpanded}
              onEdit={onEdit}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onPartialExit={onPartialExit}
              touchFriendly={isMobile}
              highlightedRowCategory={highlightedRowCategory}
              onExitAtMarket={onExitAtMarket}
            />
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[76rem] table-fixed border-separate border-spacing-0 text-center text-sm">
            <colgroup>
              {visibleColumns.map((col) => (
                <col
                  key={col.id}
                  style={{
                    width: columnWidth(col.id),
                  }}
                />
              ))}
            </colgroup>
            <thead className="bg-muted/55">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="border-b border-border/80 text-center"
                >
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className={cn(
                          journalHeaderClass(header.column.id),
                          canSort &&
                            "cursor-pointer select-none hover:bg-muted/70"
                        )}
                        onClick={header.column.getToggleSortingHandler()}
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : canSort
                                ? "none"
                                : undefined
                        }
                      >
                        <div
                          className={
                            header.column.id === "expand"
                              ? "flex justify-center"
                              : CELL_CENTER
                          }
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="bg-card">
              {pageRows.map((row, rowIndex) => (
                <MemoLiveDesktopTradeRow
                  key={row.id}
                  row={row}
                  rowId={row.id}
                  rowIndex={rowIndex}
                  expanded={expandedRowIds.has(row.id)}
                  displayCurrency={displayCurrency}
                  onToggleExpand={toggleRowExpanded}
                  earnings={getEarningsDate(row.original)}
                  earningsLoading={earningsLoading}
                  portfolioPct={portfolioWeights.get(row.original.id) ?? null}
                  highlightedRowCategory={highlightedRowCategory}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sectionOpen ? paginationBar : null}
    </section>
  );
}
