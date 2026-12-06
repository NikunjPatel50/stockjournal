"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  LineChart,
  LogOut,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeFieldValue } from "@/components/journal/datetime-field";
import { OptionsPositionDetail } from "@/components/options/journal/options-position-detail";
import {
  PositionMaxLoss,
  PositionMaxProfit,
  PositionProfit,
  PositionProfitLeft,
  PositionRoi,
  PositionVerdict,
} from "@/components/options/journal/book-profit";
import { OptionsColumnsMenu } from "@/components/options/journal/options-columns-menu";
import { OptionsTargetStopCell } from "@/components/options/journal/options-target-stop-cell";
import { strategyCategoryMeta } from "@/components/options/journal/options-strategy-badge";
import { PanelEmpty } from "@/components/data-panel";
import { AnimatedNumber, AnimatedPercent } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { useOptionMarksRevision } from "@/hooks/use-option-chain-marks";
import { useOptionsColumnPrefs } from "@/hooks/use-options-column-prefs";
import { useOptionsDeskSettings } from "@/hooks/use-desk-settings";
import { useIsJournalCompact } from "@/hooks/use-media-query";
import { useMarketQuotes, useTradeQuote } from "@/hooks/use-market-quotes";
import {
  listedUnderlyingChangePercent,
  listedUnderlyingSpot,
} from "@/lib/option-chain-marks";
import {
  visibleOptionsColumns,
  type OptionsColumnId,
} from "@/lib/options-column-prefs";
import type { OptionsPositionView } from "@/lib/options-journal";
import {
  closeOptionsPositionAtMarket,
  optionsExitMarksIncomplete,
  optionsMaxLossAmount,
  optionsMaxProfitAmount,
  optionsPositionProfit,
  optionsPositionRoi,
  optionsTargetStopProgress,
} from "@/lib/options-spread-mark";
import type { JournalTrade } from "@/lib/journal-types";
import { formatMarketPrice } from "@/lib/journal-types";
import type { CurrencyCode } from "@/lib/settings";
import { APP_CARD_SURFACE_CLASS } from "@/lib/app-shell";
import { openTradingViewDailyChart } from "@/lib/tradingview";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

const TH =
  "overflow-hidden px-1.5 py-2 text-center text-[11px] font-semibold tracking-wide text-muted-foreground";
const TD = "overflow-hidden px-1.5 py-2.5 text-center align-middle text-xs";

/** Relative widths. The table is always 100% of the card, so these scale instead of scrolling. */
const OPTIONS_COLUMN_WEIGHT: Record<OptionsColumnId | "expand" | "actions", number> = {
  expand: 3,
  underlying: 7.5,
  price: 8.5,
  strategy: 8,
  status: 5.5,
  entry: 6,
  dte: 7,
  profit: 9,
  maxProfit: 9.5,
  maxLoss: 9,
  profitLeft: 9,
  roi: 5,
  verdict: 5.5,
  targetStop: 7.5,
  actions: 9.5,
};

const OPTIONS_COLUMN_LABEL: Record<OptionsColumnId, string> = {
  underlying: "Underlying",
  price: "Price",
  strategy: "Strategy",
  status: "Status",
  entry: "Entry",
  dte: "DTE",
  profit: "Profit",
  maxProfit: "Max Profit",
  maxLoss: "Max Loss",
  profitLeft: "Profit Left",
  roi: "ROI",
  verdict: "Verdict",
  targetStop: "Target / Stop",
};

const NUMERIC_SORT_DESC = new Set<OptionsColumnId>([
  "price",
  "profit",
  "maxProfit",
  "maxLoss",
  "profitLeft",
  "roi",
  "targetStop",
  "entry",
]);

type SortDir = "asc" | "desc";
type SortState = { id: OptionsColumnId; dir: SortDir };

function defaultSortDir(id: OptionsColumnId): SortDir {
  return NUMERIC_SORT_DESC.has(id) ? "desc" : "asc";
}

function liveSpotForSort(
  position: OptionsPositionView,
  quotePrice: number | null | undefined
) {
  if (
    position.status !== "Open" &&
    !optionsExitMarksIncomplete(position.source)
  ) {
    return null;
  }
  return listedUnderlyingSpot(position.underlying, quotePrice);
}

function verdictRank(
  profit: number | null,
  maxProfit: number | null,
  profitTakePct: number
) {
  if (profit == null || maxProfit == null || maxProfit <= 0) return null;
  if (profit > maxProfit * 1.02) return 1;
  const fraction = Math.min(100, Math.max(1, profitTakePct)) / 100;
  if (profit > 0) {
    return profit >= maxProfit * fraction && profit <= maxProfit ? 2 : 1;
  }
  if (profit < 0 && -profit > maxProfit) return 0;
  return 1;
}

function columnSortValue(
  id: OptionsColumnId,
  position: OptionsPositionView,
  quotePrice: number | null | undefined,
  verdictProfitPct: number
): number | string | null {
  const spot = liveSpotForSort(position, quotePrice);
  const trade = position.source;
  switch (id) {
    case "underlying":
      return position.underlying;
    case "price":
      return spot != null && spot > 0 ? spot : null;
    case "strategy":
      return position.strategyLabel;
    case "status":
      return position.status;
    case "entry": {
      const time = parseISO(position.entryDate).getTime();
      return Number.isFinite(time) ? time : null;
    }
    case "dte":
      return position.dte;
    case "profit":
      return optionsPositionProfit(trade, spot);
    case "maxProfit":
      return optionsMaxProfitAmount(trade, spot);
    case "maxLoss": {
      const loss = optionsMaxLossAmount(trade, spot);
      return loss == null ? null : Math.abs(loss);
    }
    case "profitLeft": {
      const maxProfit = optionsMaxProfitAmount(trade, spot);
      const profit = optionsPositionProfit(trade, spot);
      if (maxProfit == null || profit == null) return null;
      return Math.max(0, maxProfit - profit);
    }
    case "roi":
      return optionsPositionRoi(trade, spot);
    case "verdict":
      return verdictRank(
        optionsPositionProfit(trade, spot),
        optionsMaxProfitAmount(trade, spot),
        verdictProfitPct
      );
    case "targetStop": {
      const progress = optionsTargetStopProgress(trade, spot);
      if (progress.marksPending) return null;
      if (progress.stopPct > 0 && progress.stopPct >= progress.targetPct) {
        return -progress.stopPct;
      }
      return progress.targetPct;
    }
  }
}

function compareSortValues(
  left: number | string | null,
  right: number | string | null,
  dir: SortDir
) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  const cmp =
    typeof left === "string" && typeof right === "string"
      ? left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" })
      : left < right
        ? -1
        : left > right
          ? 1
          : 0;
  return dir === "asc" ? cmp : -cmp;
}

function SortHeader({
  label,
  sorted,
}: {
  label: string;
  sorted: false | SortDir;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-full items-center justify-center gap-1 text-[11px] font-semibold tracking-wide",
        sorted ? "text-foreground" : "text-muted-foreground"
      )}
    >
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "inline-flex shrink-0",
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

function columnHeaderClass(id: OptionsColumnId) {
  if (
    id === "profit" ||
    id === "maxProfit" ||
    id === "maxLoss" ||
    id === "profitLeft" ||
    id === "dte"
  ) {
    return "whitespace-nowrap";
  }
  return undefined;
}

function columnCellClass(id: OptionsColumnId, dteUrgent: boolean) {
  switch (id) {
    case "underlying":
      return "truncate font-semibold";
    case "entry":
      return "whitespace-nowrap tabular-nums text-muted-foreground";
    case "dte":
      return cn(
        "whitespace-nowrap tabular-nums text-muted-foreground",
        dteUrgent && "font-medium text-amber-700 dark:text-amber-400"
      );
    case "profit":
    case "maxProfit":
    case "maxLoss":
    case "profitLeft":
      return "whitespace-nowrap font-medium";
    case "roi":
      return cn(NUMERIC_CLASS, "whitespace-nowrap");
    default:
      return undefined;
  }
}

function SpotPriceCell({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  const quote = useTradeQuote(position.source, currency);
  useOptionMarksRevision();
  const sameSymbol =
    position.underlying.toUpperCase() === position.source.ticker.toUpperCase();
  const price =
    position.status === "Open"
      ? listedUnderlyingSpot(
          position.underlying,
          sameSymbol ? quote?.price : null
        )
      : null;
  const chainChange =
    position.status === "Open"
      ? listedUnderlyingChangePercent(position.underlying)
      : null;
  if (price == null || price <= 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  const displayCurrency = quote?.currency ?? currency;
  const change = chainChange ?? quote?.changePercent ?? null;
  const changeUp = change !== null && change > 0;
  const changeDown = change !== null && change < 0;

  return (
    <div
      className={cn(
        "mx-auto flex max-w-full flex-col items-center gap-0.5 leading-tight",
        NUMERIC_CLASS
      )}
    >
      <span className="whitespace-nowrap font-semibold tabular-nums">
        <AnimatedNumber
          value={price}
          format={(amount) => formatMarketPrice(amount, displayCurrency)}
          roll={false}
        />
      </span>
      {change !== null ? (
        <span
          className={cn(
            "whitespace-nowrap text-[11px] font-medium tabular-nums",
            changeUp && "text-emerald-700 dark:text-emerald-400",
            changeDown && "text-rose-700 dark:text-rose-400",
            !changeUp && !changeDown && "text-muted-foreground"
          )}
        >
          (<AnimatedPercent value={change} decimals={2} roll={false} />)
        </span>
      ) : null}
    </div>
  );
}

function StrategyCell({
  label,
  category,
}: {
  label: string;
  category: OptionsPositionView["strategyCategory"];
}) {
  const meta = strategyCategoryMeta(category);
  const showFamily = meta.label !== label;
  return (
    <div className="mx-auto flex w-full max-w-full flex-col items-center gap-1" title={label}>
      <p className="max-w-full truncate font-medium leading-none text-foreground">
        {label}
      </p>
      {showFamily ? (
        <p
          className={cn(
            "max-w-full truncate text-[10px] font-medium uppercase leading-none tracking-[0.14em]",
            meta.tone
          )}
        >
          {meta.label}
        </p>
      ) : null}
    </div>
  );
}

function formatTableDate(iso: string) {
  const date = parseISO(iso);
  return date.getFullYear() === new Date().getFullYear()
    ? format(date, "MMM d")
    : format(date, "MMM d, yy");
}

function formatExpiryDte(position: OptionsPositionView) {
  let dateLabel: string | null = null;
  if (position.expiry) {
    try {
      dateLabel = formatTableDate(position.expiry);
    } catch {
      dateLabel = null;
    }
  }
  const days = position.dte == null ? null : `${position.dte}d`;
  if (dateLabel && days) return `${dateLabel} · ${days}`;
  return dateLabel ?? days ?? "—";
}

function OptionsColumnCell({
  id,
  position,
  currency,
}: {
  id: OptionsColumnId;
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  switch (id) {
    case "underlying":
      return position.underlying;
    case "price":
      return <SpotPriceCell position={position} currency={currency} />;
    case "strategy":
      return (
        <StrategyCell label={position.strategyLabel} category={position.strategyCategory} />
      );
    case "status":
      return (
        <span
          className={cn(
            "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            statusPill(position.status)
          )}
        >
          {position.status}
        </span>
      );
    case "entry":
      return formatTableDate(position.entryDate);
    case "dte":
      return formatExpiryDte(position);
    case "profit":
      return <PositionProfit position={position} currency={currency} />;
    case "maxProfit":
      return <PositionMaxProfit position={position} currency={currency} />;
    case "maxLoss":
      return <PositionMaxLoss position={position} currency={currency} />;
    case "profitLeft":
      return <PositionProfitLeft position={position} currency={currency} />;
    case "roi":
      return <PositionRoi position={position} />;
    case "verdict":
      return <PositionVerdict position={position} />;
    case "targetStop":
      return <OptionsTargetStopCell position={position} currency={currency} />;
  }
}

function TradingViewChartButton({
  position,
  currency,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="size-7"
      title="Open TradingView chart (daily)"
      aria-label={`Open ${position.underlying} daily chart on TradingView`}
      onClick={(event) => {
        event.stopPropagation();
        openTradingViewDailyChart(position.source, currency);
      }}
    >
      <LineChart className="size-3.5" />
    </Button>
  );
}

function statusPill(status: OptionsPositionView["status"]) {
  if (status === "Open") {
    return "border-primary/30 bg-primary/10 text-primary";
  }
  if (status === "Assigned") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200";
  }
  return "border-border bg-muted/50 text-muted-foreground";
}

function CompactField({
  label,
  children,
  align = "left",
}: {
  label: string;
  children: ReactNode;
  align?: "left" | "right";
}) {
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className={cn("mt-1 text-sm", align === "right" && "[&>*]:ml-auto")}>
        {children}
      </div>
    </div>
  );
}

function ExitAtMarketButton({
  position,
  currency,
  onExit,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
  onExit: (trade: JournalTrade) => void;
}) {
  const quote = useTradeQuote(position.source, currency);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="size-7 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-400"
      title="Exit at current price"
      aria-label={`Exit ${position.underlying} at current price`}
      onClick={() => {
        const closed = closeOptionsPositionAtMarket(
          position.source,
          formatDateTimeFieldValue(new Date()),
          quote?.price ?? null
        );
        if (!closed) {
          toast.error(`No live option price for ${position.underlying} yet`);
          return;
        }
        onExit(closed);
      }}
    >
      <LogOut className="size-3.5" />
    </Button>
  );
}

function OptionsPositionCard({
  position,
  currency,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onExit,
}: {
  position: OptionsPositionView;
  currency: CurrencyCode;
  expanded: boolean;
  onToggle: () => void;
  onEdit?: (position: OptionsPositionView) => void;
  onDelete?: (id: string) => void;
  onExit?: (trade: JournalTrade) => void;
}) {
  return (
    <li className="border-b border-border/70 last:border-b-0">
      <div className="flex items-start gap-2 px-3 py-3 sm:px-4">
        <button
          type="button"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          aria-expanded={expanded}
          aria-label={expanded ? "Hide position details" : "Show position details"}
          onClick={onToggle}
        >
          <ChevronRight
            className={cn("size-3.5 transition-transform", expanded && "rotate-90")}
          />
        </button>
        <button type="button" className="min-w-0 flex-1 text-left" onClick={onToggle}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold tracking-tight text-foreground">
                {position.underlying}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug break-words text-muted-foreground">
                {position.strategyLabel} · {formatExpiryDte(position)}
              </p>
            </div>
            <div className="min-w-0 shrink text-right">
              <PositionProfit position={position} currency={currency} />
              <p
                className={cn(
                  "mt-1 inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                  statusPill(position.status)
                )}
              >
                {position.status}
              </p>
            </div>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 px-3 pb-3 sm:grid-cols-3 sm:px-4">
        <CompactField label="Price">
          <SpotPriceCell position={position} currency={currency} />
        </CompactField>
        <CompactField label="Max Profit" align="right">
          <PositionMaxProfit position={position} currency={currency} />
        </CompactField>
        <CompactField label="Max Loss" align="right">
          <PositionMaxLoss position={position} currency={currency} />
        </CompactField>
        <CompactField label="Profit Left">
          <PositionProfitLeft position={position} currency={currency} />
        </CompactField>
        <CompactField label="ROI" align="right">
          <PositionRoi position={position} />
        </CompactField>
        <CompactField label="Verdict">
          <PositionVerdict position={position} />
        </CompactField>
        <CompactField label="Entry">
          <span className="text-xs text-foreground">
            {format(parseISO(position.entryDate), "MMM d, yyyy")}
          </span>
        </CompactField>
      </div>

      <div className="px-3 pb-3 sm:px-4">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Target / Stop
        </p>
        <OptionsTargetStopCell position={position} currency={currency} />
      </div>

      <div className="flex justify-end px-3 pb-3 sm:px-4">
        <div className="inline-flex items-center justify-center gap-0.5">
          {position.status === "Open" && onExit ? (
            <ExitAtMarketButton
              position={position}
              currency={currency}
              onExit={onExit}
            />
          ) : null}
          <TradingViewChartButton position={position} currency={currency} />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${position.underlying}`}
            disabled={!onEdit}
            onClick={() => onEdit?.(position)}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${position.underlying}`}
            disabled={!onDelete}
            onClick={() => onDelete?.(position.id)}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {expanded ? (
        <div className="border-t border-border/60 bg-muted/10 px-3 py-4 sm:px-4">
          <OptionsPositionDetail position={position} currency={currency} />
        </div>
      ) : null}
    </li>
  );
}

type OptionsPositionsTableProps = {
  title: string;
  subtitle?: string;
  positions: OptionsPositionView[];
  currency: CurrencyCode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  onEdit?: (position: OptionsPositionView) => void;
  onDelete?: (id: string) => void;
  onExit?: (trade: JournalTrade) => void;
};

export function OptionsPositionsTable({
  title,
  subtitle,
  positions,
  currency,
  collapsible = false,
  defaultOpen = true,
  onEdit,
  onDelete,
  onExit,
}: OptionsPositionsTableProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortState>({ id: "entry", dir: "desc" });
  const isCompact = useIsJournalCompact();
  const { highlightDteDays, verdictProfitPct } = useOptionsDeskSettings();
  const { getQuote, quoteRevision } = useMarketQuotes();
  const optionMarksRevision = useOptionMarksRevision();
  const [columnPrefs, setColumnPrefs] = useOptionsColumnPrefs();
  const columns = useMemo(() => visibleOptionsColumns(columnPrefs), [columnPrefs]);
  const columnWeightTotal = useMemo(
    () =>
      OPTIONS_COLUMN_WEIGHT.expand +
      OPTIONS_COLUMN_WEIGHT.actions +
      columns.reduce((sum, id) => sum + OPTIONS_COLUMN_WEIGHT[id], 0),
    [columns]
  );
  const columnWidth = (id: OptionsColumnId | "expand" | "actions") =>
    `${(OPTIONS_COLUMN_WEIGHT[id] / columnWeightTotal) * 100}%`;

  const sorted = useMemo(() => {
    void quoteRevision;
    void optionMarksRevision;
    return [...positions].sort((a, b) => {
      const left = columnSortValue(
        sort.id,
        a,
        getQuote(a.source)?.price,
        verdictProfitPct
      );
      const right = columnSortValue(
        sort.id,
        b,
        getQuote(b.source)?.price,
        verdictProfitPct
      );
      const cmp = compareSortValues(left, right, sort.dir);
      if (cmp !== 0) return cmp;
      return (
        parseISO(b.entryDate).getTime() - parseISO(a.entryDate).getTime()
      );
    });
  }, [
    getQuote,
    optionMarksRevision,
    positions,
    quoteRevision,
    sort.dir,
    sort.id,
    verdictProfitPct,
  ]);

  function toggleSort(id: OptionsColumnId) {
    setSort((current) =>
      current.id === id
        ? { id, dir: current.dir === "asc" ? "desc" : "asc" }
        : { id, dir: defaultSortDir(id) }
    );
  }

  const sectionOpen = !collapsible || open;

  return (
    <section className={cn(APP_CARD_SURFACE_CLASS, "min-w-0")}>
      <header
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5",
          sectionOpen && "border-b border-border"
        )}
      >
        {collapsible ? (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-start gap-2 text-left"
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronRight
              className={cn(
                "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-90"
              )}
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                {title}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  ({positions.length})
                </span>
              </h3>
              {subtitle ? (
                <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          </button>
        ) : (
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">
              {title}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                ({positions.length})
              </span>
            </h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        )}
        {isCompact ? null : (
          <OptionsColumnsMenu prefs={columnPrefs} onChange={setColumnPrefs} />
        )}
      </header>

      {!sectionOpen ? null : sorted.length === 0 ? (
        <div className="p-4 sm:p-5">
          <PanelEmpty
            title={`No ${title.toLowerCase()}`}
            hint="Adjust filters or log a new options position to populate this section."
          />
        </div>
      ) : isCompact ? (
        <ul>
          {sorted.map((position) => (
            <OptionsPositionCard
              key={position.id}
              position={position}
              currency={currency}
              expanded={expandedId === position.id}
              onToggle={() =>
                setExpandedId((id) => (id === position.id ? null : position.id))
              }
              onEdit={onEdit}
              onDelete={onDelete}
              onExit={onExit}
            />
          ))}
        </ul>
      ) : (
        <div className="min-w-0">
          <table className="w-full table-fixed border-collapse text-center">
            <colgroup>
              <col style={{ width: columnWidth("expand") }} />
              {columns.map((id) => (
                <col key={id} style={{ width: columnWidth(id) }} />
              ))}
              <col style={{ width: columnWidth("actions") }} />
            </colgroup>
            <thead className="border-b border-border bg-muted/20">
              <tr>
                <th className={cn(TH, "px-1")} />
                {columns.map((id) => {
                  const active = sort.id === id;
                  return (
                    <th
                      key={id}
                      className={cn(TH, columnHeaderClass(id), "group p-0")}
                      aria-sort={
                        active
                          ? sort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        className="flex h-full min-h-8 w-full items-center justify-center px-1.5 py-2"
                        onClick={() => toggleSort(id)}
                      >
                        <SortHeader
                          label={OPTIONS_COLUMN_LABEL[id]}
                          sorted={active ? sort.dir : false}
                        />
                      </button>
                    </th>
                  );
                })}
                <th className={TH}>Actions</th>
              </tr>
            </thead>
            <tbody>
                {sorted.map((position) => {
                  const expanded = expandedId === position.id;
                  const dteUrgent =
                    highlightDteDays > 0 &&
                    position.status === "Open" &&
                    position.dte != null &&
                    position.dte <= highlightDteDays;
                  return (
                  <Fragment key={position.id}>
                    <tr
                      className={cn(
                        "cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/15",
                        dteUrgent && "bg-amber-500/5"
                      )}
                      onClick={() =>
                        setExpandedId(expanded ? null : position.id)
                      }
                    >
                      <td className={cn(TD, "px-1")}>
                        <button
                          type="button"
                          className="mx-auto flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedId(expanded ? null : position.id);
                          }}
                          aria-expanded={expanded}
                        >
                          <ChevronDown
                            className={cn(
                              "size-4 transition-transform",
                              !expanded && "-rotate-90"
                            )}
                          />
                        </button>
                      </td>
                      {columns.map((id) => (
                        <td key={id} className={cn(TD, columnCellClass(id, dteUrgent))}>
                          <OptionsColumnCell
                            id={id}
                            position={position}
                            currency={currency}
                          />
                        </td>
                      ))}
                      <td className={TD} onClick={(event) => event.stopPropagation()}>
                        <div className="inline-flex justify-center gap-0.5">
                          {position.status === "Open" && onExit ? (
                            <ExitAtMarketButton
                              position={position}
                              currency={currency}
                              onExit={onExit}
                            />
                          ) : null}
                          <TradingViewChartButton position={position} currency={currency} />
                          {onEdit ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="size-7"
                              onClick={() => onEdit(position)}
                              aria-label="Edit position"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                          ) : null}
                          {onDelete ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="size-7 text-muted-foreground hover:text-destructive"
                              onClick={() => onDelete(position.id)}
                              aria-label="Delete position"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                    {expanded ? (
                      <tr className="border-b border-border/60 bg-muted/10">
                        <td colSpan={columns.length + 2} className="px-4 py-4 sm:px-5">
                          <OptionsPositionDetail
                            position={position}
                            currency={currency}
                          />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
