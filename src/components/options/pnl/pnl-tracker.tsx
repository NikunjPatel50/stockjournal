"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  fetchCloudPnlTracker,
  saveCloudPnlTracker,
} from "@/app/actions/pnl-tracker-sync";
import { AppPageHeader } from "@/components/app-page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PillSegment } from "@/components/ui/pill-segment";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";
import {
  addDays,
  currentTrackerYear,
  dedupePnlTrades,
  ensureDefaultHolidays,
  formatInr,
  loadPnlTrackerState,
  longDate,
  mondayOf,
  parseYmd,
  pnlClass,
  PNL_DAYS,
  PNL_MONTHS,
  PNL_MONTHS_SHORT,
  PNL_TRACKER_YEARS,
  savePnlTrackerState,
  shortDate,
  buildEquityReturnLedger,
  equityScopedPeriodReturnPct,
  pnlTradeHoldDays,
  formatSignedPercent,
  deployedCapitalFromLegs,
  pnlFromLegs,
  roundMoney,
  sumCapitalDeployed,
  sumPnl,
  sumPnlOnDeployedCapital,
  toYmd,
  tradeDeployedCapital,
  tradeResult,
  tradeResultLabel,
  tradeReturnDisplay,
  tradesIn,
  tradesOn,
  openTradesAsOf,
  closedTradesOn,
  dayViewTradeCount,
  isPnlTradeOpen,
  tradingDaysOf,
  tradingDaysOpenCount,
  type MarketHoliday,
  type PnlCategory,
  type PnlTrade,
  type PnlTrackerState,
} from "@/lib/pnl-tracker";
import { pnlTrackerFromDisplay, subscribeUserSettingsLive } from "@/lib/user-settings-live";
import styles from "./pnl-tracker.module.css";

type View = "summary" | "track" | "holidays";
type Nav = { month: number | null; week: string | null; date: string | null };
type TradeOutcomeFilter = "all" | "win" | "loss";
type SummaryDesk = "all" | PnlCategory;

const TRADES_PAGE_SIZE = 10;
const DAY_TRADE_FORM_ID = "pnl-day-trade-form";

const EMPTY_NAV: Nav = { month: null, week: null, date: null };

function cx(...names: Array<string | false | null | undefined>) {
  return names.filter(Boolean).join(" ");
}

function formatChartAxisInr(value: number) {
  if (value === 0) return "0";
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 100000) return `${sign}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 10000) return `${sign}${Math.round(abs / 1000)}k`;
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(abs)}`;
}

function chartYAxisTicks(maxPos: number, maxNeg: number) {
  const ticks = new Set<number>([0]);
  if (maxPos > 0) {
    ticks.add(maxPos);
    const mid = maxPos / 2;
    if (mid >= maxPos * 0.12) ticks.add(mid);
  }
  if (maxNeg > 0) {
    ticks.add(-maxNeg);
    const mid = -maxNeg / 2;
    if (Math.abs(mid) >= maxNeg * 0.12) ticks.add(mid);
  }
  return [...ticks].sort((left, right) => left - right);
}

function tradeSignature(trade: PnlTrade) {
  return [
    trade.id,
    trade.date,
    trade.category,
    trade.instrument,
    trade.pnl,
    trade.capital ?? "",
    trade.quantity ?? "",
    trade.entryPrice ?? "",
    trade.exitPrice ?? "",
    trade.exitDate ?? "",
    trade.note,
  ].join("|");
}

function pnlSignature(state: PnlTrackerState) {
  return [...state.trades.map(tradeSignature), ...state.holidays.map((holiday) => holiday.date)]
    .sort()
    .join("\n");
}

function mergePnlTracker(local: PnlTrackerState, cloud: PnlTrackerState): PnlTrackerState {
  const byId = new Map<string, PnlTrade>();
  for (const trade of dedupePnlTrades(cloud.trades)) {
    byId.set(trade.id, trade);
  }
  for (const trade of dedupePnlTrades(local.trades)) {
    const existing = byId.get(trade.id);
    if (!existing) {
      byId.set(trade.id, trade);
      continue;
    }
    if (isPnlTradeOpen(existing) && !isPnlTradeOpen(trade)) {
      byId.set(trade.id, trade);
    }
  }
  const holidays = new Map<string, MarketHoliday>();
  for (const holiday of [...cloud.holidays, ...local.holidays]) {
    holidays.set(holiday.date, holiday);
  }
  return {
    trades: dedupePnlTrades([...byId.values()]),
    holidays: ensureDefaultHolidays([...holidays.values()]),
  };
}

function parseLivePnlState(display: unknown): PnlTrackerState {
  const tracker = pnlTrackerFromDisplay(display);
  const holidays = Array.isArray(tracker.holidays)
    ? tracker.holidays.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const holiday = item as Record<string, unknown>;
        if (typeof holiday.date !== "string" || typeof holiday.name !== "string") return [];
        return [{ date: holiday.date, name: holiday.name } satisfies MarketHoliday];
      })
    : [];
  const trades = Array.isArray(tracker.trades)
    ? tracker.trades.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const trade = item as Record<string, unknown>;
        if (
          typeof trade.id !== "string" ||
          typeof trade.date !== "string" ||
          (trade.category !== "options" && trade.category !== "equity") ||
          typeof trade.instrument !== "string" ||
          typeof trade.pnl !== "number" ||
          !Number.isFinite(trade.pnl)
        ) {
          return [];
        }
        return [
          {
            id: trade.id,
            date: trade.date,
            category: trade.category,
            instrument: trade.instrument,
            pnl: trade.pnl,
            note: typeof trade.note === "string" ? trade.note : "",
            capital:
              typeof trade.capital === "number" && Number.isFinite(trade.capital) && trade.capital > 0
                ? Math.round(trade.capital * 100) / 100
                : null,
            quantity:
              typeof trade.quantity === "number" && Number.isFinite(trade.quantity) && trade.quantity > 0
                ? roundMoney(trade.quantity)
                : null,
            entryPrice:
              typeof trade.entryPrice === "number" &&
              Number.isFinite(trade.entryPrice) &&
              trade.entryPrice > 0
                ? roundMoney(trade.entryPrice)
                : null,
            exitPrice:
              typeof trade.exitPrice === "number" &&
              Number.isFinite(trade.exitPrice) &&
              trade.exitPrice >= 0
                ? roundMoney(trade.exitPrice)
                : null,
            exitDate:
              typeof trade.exitDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(trade.exitDate)
                ? trade.exitDate
                : null,
          } satisfies PnlTrade,
        ];
      })
    : [];
  return { holidays: ensureDefaultHolidays(holidays), trades: dedupePnlTrades(trades) };
}

function parseLegInput(raw: string, allowZero = false): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (Number.isNaN(value) || value < 0 || (!allowZero && value <= 0)) return null;
  return roundMoney(value);
}

function OpenTradeRow({
  trade,
  date,
  holidays,
  editingId,
  onEdit,
  onDelete,
  onClose,
}: {
  trade: PnlTrade;
  date: string;
  holidays: MarketHoliday[];
  editingId: string | null;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: (trade: PnlTrade, exitPrice: number) => void;
}) {
  const [exitOpen, setExitOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (exitOpen) inputRef.current?.focus();
  }, [exitOpen]);

  function dismissExit() {
    setExitOpen(false);
    setDraft("");
    setInvalid(false);
  }

  function commitExit(dismissWhenEmpty = false) {
    const trimmed = draft.trim();
    if (trimmed === "") {
      setInvalid(false);
      if (dismissWhenEmpty) dismissExit();
      return;
    }
    const exitPrice = parseLegInput(draft, true);
    if (exitPrice == null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onClose(trade, exitPrice);
    dismissExit();
  }

  const deployed = tradeDeployedCapital(trade);

  return (
    <tr className={trade.id === editingId ? styles.editing : undefined}>
      <td data-label="Category">
        <span className={styles.chip}>{trade.category === "options" ? "Options" : "Equity"}</span>
      </td>
      <td data-label="Stock Name">{trade.instrument}</td>
      <td data-label="Qty" className={styles.num}>
        {trade.quantity ?? "–"}
      </td>
      <td data-label="Entry" className={styles.num}>
        {trade.entryPrice != null ? formatInr(trade.entryPrice) : "–"}
      </td>
      <td data-label="Exit (₹)" className={styles.num}>
        {!exitOpen ? (
          <button
            type="button"
            className={styles.dayTableExitTrigger}
            onClick={() => setExitOpen(true)}
            aria-label={`Set exit price for ${trade.instrument}`}
          >
            –
          </button>
        ) : (
          <input
            ref={inputRef}
            type="number"
            className={cx(styles.dayTableInput, invalid && styles.dayTableInputError)}
            step="0.01"
            min="0"
            inputMode="decimal"
            placeholder="Exit"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setInvalid(false);
            }}
            onBlur={() => commitExit(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitExit(false);
              }
              if (event.key === "Escape") {
                event.preventDefault();
                dismissExit();
              }
            }}
            aria-label={`Exit price for ${trade.instrument}`}
            aria-invalid={invalid}
          />
        )}
      </td>
      <td data-label="Capital" className={styles.num}>
        {deployed ? formatInr(deployed) : "–"}
      </td>
      <td data-label="Days" className={styles.num}>
        {tradingDaysOpenCount(trade.date, date, holidays)}
      </td>
      <td data-label="Action" className={styles.actionCol}>
        <div className={styles.actions}>
          {exitOpen ? (
            <button
              type="button"
              className={cx(styles.btn, styles.sm, styles.dayTableSaveBtn)}
              aria-label="Save exit price and close trade"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commitExit(false)}
            >
              Save
            </button>
          ) : (
            <button
              type="button"
              className={cx(styles.btn, styles.iconBtn, styles.ghost)}
              aria-label="Edit open trade"
              title="Edit open trade"
              onClick={() => onEdit(trade.id)}
            >
              <Pencil aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className={cx(styles.btn, styles.iconBtn, styles.danger)}
            aria-label="Delete open trade"
            onClick={() => onDelete(trade.id)}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}

function tradeCalendarDate(value: string) {
  const date = parseYmd(value);
  return `${String(date.getDate()).padStart(2, "0")} ${PNL_MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

function tradeHoldDaysDisplay(trade: PnlTrade, holidays: MarketHoliday[]) {
  if (isPnlTradeOpen(trade)) {
    return tradingDaysOpenCount(trade.date, toYmd(new Date()), holidays);
  }
  const hold = pnlTradeHoldDays(trade, holidays);
  return hold != null ? hold : "–";
}

function returnLabel(pnl: number, capital: number | null | undefined) {
  if (capital == null || capital <= 0) return "–";
  const percent = (pnl / capital) * 100;
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(1)}%`;
}

function newTradeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function PnlTracker({ userId }: { userId: string }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PnlTrackerState>({ holidays: [], trades: [] });
  const [year, setYear] = useState(currentTrackerYear);
  const [view, setView] = useState<View>("summary");
  const [summaryDesk, setSummaryDesk] = useState<SummaryDesk>("all");
  const [nav, setNav] = useState<Nav>(EMPTY_NAV);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const tipRef = useRef<HTMLDivElement>(null);
  const showTip = useCallback((tip: {
    x: number;
    y: number;
    title: string;
    options: number;
    equity: number;
    total: number;
    count: number;
  } | null) => {
    const node = tipRef.current;
    if (!node) return;
    if (!tip) {
      node.classList.remove(styles.tipShow, styles.tipGood, styles.tipBad);
      return;
    }
    node.style.transform = `translate3d(${tip.x}px, ${tip.y}px, 0)`;
    node.classList.toggle(styles.tipGood, tip.count > 0 && tip.total >= 0);
    node.classList.toggle(styles.tipBad, tip.count > 0 && tip.total < 0);
    const title = node.querySelector<HTMLElement>("[data-tip-title]");
    const net = node.querySelector<HTMLElement>("[data-tip-net]");
    const options = node.querySelector<HTMLElement>("[data-tip-options]");
    const equity = node.querySelector<HTMLElement>("[data-tip-equity]");
    const count = node.querySelector<HTMLElement>("[data-tip-count]");
    if (title) title.textContent = tip.title;
    if (net) {
      net.textContent = tip.count ? formatInr(tip.total) : "No trades";
      net.className = tip.count ? styles[pnlClass(tip.total)] : "";
    }
    if (options) {
      options.textContent = tip.count ? formatInr(tip.options) : "–";
      options.className = styles[pnlClass(tip.options)];
    }
    if (equity) {
      equity.textContent = tip.count ? formatInr(tip.equity) : "–";
      equity.className = styles[pnlClass(tip.equity)];
    }
    if (count) count.textContent = String(tip.count);
    node.classList.add(styles.tipShow);
  }, []);

  const stateRef = useRef(state);
  const pushedSignatureRef = useRef("");
  const savingRef = useRef(false);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let cancel = false;
    const local = loadPnlTrackerState(userId);
    setState(local);
    setReady(true);
    void (async () => {
      const cloud = await fetchCloudPnlTracker();
      if (cancel || !cloud.ok) return;
      const merged = mergePnlTracker(local, cloud.state);
      if (cancel) return;
      try {
        savePnlTrackerState(userId, merged);
      } catch {
        // This browser can still show the account copy.
      }
      setState(merged);
      pushedSignatureRef.current = pnlSignature(merged);
      if (pnlSignature(merged) !== pnlSignature(cloud.state)) {
        savingRef.current = true;
        await saveCloudPnlTracker(merged);
        savingRef.current = false;
      }
    })();

    const stopLive = subscribeUserSettingsLive(userId, (row) => {
      if (cancel || savingRef.current) return;
      const remote = parseLivePnlState(row.display);
      const signature = pnlSignature(remote);
      if (signature === pnlSignature(stateRef.current)) return;
      if (signature === pushedSignatureRef.current) return;
      try {
        savePnlTrackerState(userId, remote);
      } catch {
        // Still show the live account copy.
      }
      pushedSignatureRef.current = signature;
      setState(remote);
    });

    return () => {
      cancel = true;
      stopLive();
    };
  }, [userId]);

  function persist(next: PnlTrackerState, message?: string) {
    setState(next);
    pushedSignatureRef.current = pnlSignature(next);
    try {
      savePnlTrackerState(userId, next);
    } catch {
      showToast("Could not save in this browser");
      return;
    }
    savingRef.current = true;
    void saveCloudPnlTracker(next).finally(() => {
      savingRef.current = false;
    });
    if (message) showToast(message);
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 1700);
  }

  const days = useMemo(
    () => (ready ? tradingDaysOf(year, state.holidays) : []),
    [ready, year, state.holidays]
  );
  const yearTrades = tradesIn(state.trades, days);

  function changeYear(next: number) {
    const bounded = Math.min(
      Math.max(next, PNL_TRACKER_YEARS[0]),
      PNL_TRACKER_YEARS[PNL_TRACKER_YEARS.length - 1]
    );
    setYear(bounded);
    setNav(EMPTY_NAV);
    setEditingId(null);
  }

  function openDate(date: string) {
    const nextYear = Number(date.slice(0, 4));
    if ((PNL_TRACKER_YEARS as readonly number[]).includes(nextYear)) setYear(nextYear);
    setNav({ month: Number(date.slice(5, 7)), week: mondayOf(date), date });
    setEditingId(null);
  }

  function latestTradingDate() {
    const trading = tradingDaysOf(year, state.holidays);
    const today = toYmd(new Date());
    return (
      trading.find((day) => day === today) ??
      [...trading].reverse().find((day) => day <= today) ??
      trading[0] ??
      null
    );
  }

  function openTrack() {
    setView("track");
    const date = latestTradingDate();
    if (!date) {
      showToast("No trading day in this year");
      return;
    }
    openDate(date);
  }

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <AppPageHeader title="P/L Tracker" />
      <div className={cx("flex min-w-0 flex-wrap items-center justify-between gap-3", view === "summary" && styles.toolbarTight)}>
        <SectionTabs
          view={view}
          onView={(next) => {
            if (next === "track") openTrack();
            else setView(next);
          }}
        />
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <YearSelect year={year} onYear={changeYear} />
          {view === "track" && !nav.date ? (
            <button
              type="button"
              className="h-9 shrink-0 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white shadow-[0_1px_6px_rgba(16,185,129,0.45)] transition-colors hover:bg-emerald-700"
              onClick={() => {
                const date = latestTradingDate();
                if (!date) {
                  showToast("No trading day in this year");
                  return;
                }
                openDate(date);
              }}
            >
              Add trade
            </button>
          ) : null}
        </div>
      </div>
      {!ready ? null : (
    <div className={cx(styles.root, view === "summary" && styles.rootSummaryTight)}>
      <main className={styles.main}>
        {view === "summary" ? (
          <Summary
            year={year}
            days={days}
            holidays={state.holidays}
            trades={yearTrades}
            allTrades={state.trades}
            desk={summaryDesk}
            onDesk={setSummaryDesk}
            onYear={changeYear}
            onTip={showTip}
          />
        ) : null}
        {view === "track" ? (
          <Track
            year={year}
            nav={nav}
            holidays={state.holidays}
            trades={state.trades}
            editingId={editingId}
            onYear={changeYear}
            onNav={(next) => {
              setNav(next);
              setEditingId(null);
            }}
            onOpenDate={openDate}
            onEdit={setEditingId}
            onSaveTrade={(trade) => {
              const existing = editingId
                ? state.trades.find((item) => item.id === editingId)
                : null;
              if (existing) {
                persist(
                  {
                    ...state,
                    trades: state.trades.map((item) =>
                      item.id === existing.id ? { ...item, ...trade } : item
                    ),
                  },
                  "Trade updated"
                );
                setEditingId(null);
                return;
              }
              persist(
                {
                  ...state,
                  trades: [
                    ...state.trades,
                    {
                      id: newTradeId(),
                      date: nav.date ?? "",
                      ...trade,
                    },
                  ],
                },
                "Trade added"
              );
            }}
            onCancelEdit={() => setEditingId(null)}
            onDelete={(id) => {
              persist(
                { ...state, trades: state.trades.filter((trade) => trade.id !== id) },
                "Trade deleted"
              );
              if (editingId === id) setEditingId(null);
            }}
            onUpdateTrade={(id, patch) => {
              const existing = state.trades.find((trade) => trade.id === id);
              if (!existing) return;
              persist(
                {
                  ...state,
                  trades: state.trades.map((trade) =>
                    trade.id === id ? { ...trade, ...patch } : trade
                  ),
                },
                patch.exitPrice != null ? "Trade closed" : "Trade updated"
              );
              if (editingId === id) setEditingId(null);
            }}
          />
        ) : null}
        {view === "holidays" ? (
          <Holidays
            holidays={state.holidays}
            trades={state.trades}
            onAdd={(holiday) => {
              if (state.holidays.some((item) => item.date === holiday.date)) {
                showToast("Already listed");
                return;
              }
              const weekday = parseYmd(holiday.date).getDay();
              if (weekday === 0 || weekday === 6) {
                showToast("Weekends are already skipped");
                return;
              }
              persist(
                { ...state, holidays: [...state.holidays, holiday] },
                "Holiday added"
              );
            }}
            onRemove={(date) =>
              persist(
                { ...state, holidays: state.holidays.filter((item) => item.date !== date) },
                "Holiday removed"
              )
            }
            onReset={() => {
              if (!window.confirm("Delete all trades? Export a CSV first to keep a copy.")) return;
              persist({ ...state, trades: [] }, "All trades deleted");
            }}
          />
        ) : null}
      </main>

      <div className={cx(styles.toast, toast && styles.toastShow)}>{toast}</div>
      <div ref={tipRef} className={styles.tip}>
        <div className={styles.tipTitle} data-tip-title />
        <div className={cx(styles.tipRow, styles.tipNet)}><span>Net P&L</span><b data-tip-net /></div>
        <div className={styles.tipRow}><span>Options</span><b data-tip-options /></div>
        <div className={styles.tipRow}><span>Equity</span><b data-tip-equity /></div>
        <div className={styles.tipRow}><span>Trades</span><b data-tip-count /></div>
      </div>
    </div>
      )}
    </div>
  );
}

const SECTION_TABS = [
  ["summary", "Summary"],
  ["track", "Track Trades"],
  ["holidays", "Holidays"],
] as const;

function SectionTabs({ view, onView }: { view: View; onView: (view: View) => void }) {
  return (
    <Tabs
      value={view}
      onValueChange={(next) => {
        if (next === "summary" || next === "track" || next === "holidays") onView(next);
      }}
      className="w-full min-w-0 max-w-lg flex-1"
    >
      <TabsList
        variant="pill"
        pillLayoutId="pnl-section-pill"
        className="grid! h-12! w-full! grid-cols-3 items-stretch gap-0.5 border-2! border-foreground/35! p-0.5"
      >
        {SECTION_TABS.map(([id, label]) => (
          <TabsTrigger
            key={id}
            value={id}
            onClick={() => {
              if (id === "track" && view === "track") onView("track");
            }}
            className="after:hidden flex! h-full! w-full min-w-0 items-center justify-center p-0 text-base! font-semibold leading-none"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function PeriodSelect({
  label,
  value,
  onChange,
  options,
  compact = false,
  disabled = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  compact?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label;
  const triggerClass = compact
    ? "h-8! min-w-[9.5rem] justify-between gap-2 rounded-full border-2! border-foreground/35! bg-card px-3 py-0 text-xs font-semibold text-foreground shadow-none hover:bg-muted/30 disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:text-muted-foreground"
    : "h-9! min-w-36 justify-between gap-3 rounded-full border-2! border-foreground/35! bg-card px-4 py-0 text-sm font-semibold text-foreground shadow-none hover:bg-muted/30 disabled:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground";

  return (
    <Select
      value={value || null}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger
        aria-label={label}
        disabled={disabled}
        size="sm"
        className={triggerClass}
      >
        {disabled || !value || !selectedLabel ? (
          <SelectValue placeholder={placeholder ?? label} />
        ) : (
          <span className="min-w-0 flex-1 truncate text-left">{selectedLabel}</span>
        )}
      </SelectTrigger>
      <SelectContent align="end">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function YearSelect({ year, onYear }: { year: number; onYear: (year: number) => void }) {
  return (
    <Select
      value={String(year)}
      onValueChange={(next) => {
        const value = Number(next);
        if ((PNL_TRACKER_YEARS as readonly number[]).includes(value)) onYear(value);
      }}
    >
      <SelectTrigger
        aria-label="Year"
        className="h-10! gap-2 rounded-full border-2! border-foreground/35! bg-card px-3 text-xs font-medium shadow-none hover:bg-muted/30"
      >
        <span className="text-muted-foreground">Year</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {PNL_TRACKER_YEARS.map((item) => (
          <SelectItem key={item} value={String(item)}>
            {item}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Summary({
  year,
  days,
  holidays,
  trades,
  allTrades,
  desk,
  onDesk,
  onYear,
  onTip,
}: {
  year: number;
  days: string[];
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  allTrades: PnlTrade[];
  desk: SummaryDesk;
  onDesk: (desk: SummaryDesk) => void;
  onYear: (year: number) => void;
  onTip: (tip: {
    x: number;
    y: number;
    title: string;
    options: number;
    equity: number;
    total: number;
    count: number;
  } | null) => void;
}) {
  const [period, setPeriod] = useState<"year" | "month" | "week">("year");
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const weeks = (() => {
    const groups = new Map<string, string[]>();
    for (const day of days) {
      const monday = mondayOf(day);
      const list = groups.get(monday) ?? [];
      list.push(day);
      groups.set(monday, list);
    }
    return [...groups.entries()].map(([monday, dates]) => ({
      monday,
      dates,
      label: `${shortDate(monday)} – ${shortDate(dates[dates.length - 1])}`,
    }));
  })();
  const today = toYmd(new Date());
  const selectedWeek =
    weeks.find((week) => week.monday === weekStart) ??
    [...weeks].reverse().find((week) => week.dates.some((date) => date <= today)) ??
    weeks[weeks.length - 1];
  const scopedDays =
    period === "month"
      ? days.filter((date) => Number(date.slice(5, 7)) === month)
      : period === "week"
        ? selectedWeek?.dates ?? []
        : days;
  const deskTrades = useMemo(
    () => (desk === "all" ? trades : trades.filter((trade) => trade.category === desk)),
    [desk, trades]
  );
  const monthOptions = useMemo(() => {
    const withTrades = PNL_MONTHS.map((name, index) => {
      const monthNumber = index + 1;
      return {
        value: String(monthNumber),
        label: name,
      };
    }).filter((option) =>
      deskTrades.some((trade) => Number(trade.date.slice(5, 7)) === Number(option.value))
    );
    return withTrades;
  }, [deskTrades]);
  const weekOptions = useMemo(() => {
    const withTrades = weeks.filter((week) =>
      deskTrades.some((trade) => week.dates.includes(trade.date))
    );
    return (withTrades.length ? withTrades : weeks).map((week) => ({
      value: week.monday,
      label: week.label,
    }));
  }, [deskTrades, weeks]);
  const resolvedMonthOptions =
    monthOptions.length > 0
      ? monthOptions
      : [{ value: String(month), label: PNL_MONTHS[month - 1]! }];
  useEffect(() => {
    if (period !== "month") return;
    const available = resolvedMonthOptions.map((option) => Number(option.value));
    if (available.length && !available.includes(month)) {
      setMonth(available[available.length - 1]!);
    }
  }, [desk, period, resolvedMonthOptions, month]);
  useEffect(() => {
    if (period !== "week" || !weekOptions.length) return;
    if (!weekOptions.some((option) => option.value === weekStart)) {
      setWeekStart(weekOptions[weekOptions.length - 1]!.value);
    }
  }, [desk, period, weekOptions, weekStart]);
  const scopedTrades = tradesIn(deskTrades, scopedDays);
  const deskLabel = desk === "all" ? "all trades" : desk === "equity" ? "equity only" : "options only";
  const total = sumPnl(scopedTrades);
  const options = sumPnl(scopedTrades, "options");
  const equity = sumPnl(scopedTrades, "equity");
  const scopedEquityTrades = useMemo(
    () => scopedTrades.filter((trade) => trade.category === "equity"),
    [scopedTrades]
  );
  const equityPeriodReturnPct = equityScopedPeriodReturnPct(allTrades, scopedEquityTrades);
  const equityPeriodLabel =
    period === "year" ? "year" : period === "month" ? "month" : "week";
  const activeDays = scopedDays
    .filter((date) => tradesOn(scopedTrades, date).length)
    .map((date) => ({ date, total: sumPnl(tradesOn(scopedTrades, date)) }));
  const wins = activeDays.filter((day) => day.total >= 0).length;
  const winRate = activeDays.length ? wins / activeDays.length : null;
  const categoryWinRate = (category: PnlCategory) => {
    const totals = scopedDays
      .map((date) => {
        const dayTrades = tradesOn(scopedTrades, date).filter((trade) => trade.category === category);
        return dayTrades.length ? sumPnl(dayTrades) : null;
      })
      .filter((value): value is number => value != null);
    return totals.length ? totals.filter((value) => value >= 0).length / totals.length : null;
  };
  const optionsWinRate = categoryWinRate("options");
  const equityWinRate = categoryWinRate("equity");
  const formatRate = (rate: number | null) => (rate == null ? "–" : `${(rate * 100).toFixed(1)}%`);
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
  const bucket = (key: string, label: string, name: string, dateList: string[]) => {
    const bucketTrades = tradesIn(deskTrades, dateList);
    return {
      key,
      label,
      name,
      options: sumPnl(bucketTrades, "options"),
      equity: sumPnl(bucketTrades, "equity"),
      total: sumPnl(bucketTrades),
      count: bucketTrades.length,
    };
  };
  const buckets =
    period === "month"
      ? weeks
          .filter((week) => week.dates.some((date) => Number(date.slice(5, 7)) === month))
          .map((week) =>
            bucket(
              week.monday,
              shortDate(week.monday),
              week.label,
              week.dates.filter((date) => Number(date.slice(5, 7)) === month)
            )
          )
      : period === "week"
        ? (selectedWeek?.dates ?? []).map((date) => bucket(date, shortDate(date).slice(0, 2), longDate(date), [date]))
        : PNL_MONTHS.map((name, index) => {
            const monthNumber = index + 1;
            return bucket(
              String(monthNumber),
              PNL_MONTHS_SHORT[index],
              `${name} ${year}`,
              days.filter((date) => Number(date.slice(5, 7)) === monthNumber)
            );
          });
  const width = 640;
  const height = 200;
  const yAxisPad = 48;
  const padRight = 16;
  const plotLeft = yAxisPad;
  const plotRight = width - padRight;
  const plotWidth = plotRight - plotLeft;
  const labelBand = 16;
  const topPad = 8;
  const plotBottom = height - labelBand;
  const plotTop = topPad;
  const plotHeight = plotBottom - plotTop;
  const maxPos = Math.max(0, ...buckets.map((item) => Math.max(0, item.total)));
  const maxNeg = Math.max(0, ...buckets.map((item) => Math.max(0, -item.total)));
  let zeroY: number;
  let posScale: number;
  let negScale: number;
  if (maxNeg <= 0) {
    zeroY = plotBottom - 2;
    posScale = (zeroY - plotTop) / Math.max(maxPos, 1);
    negScale = 0;
  } else if (maxPos <= 0) {
    zeroY = plotTop + 2;
    posScale = 0;
    negScale = (plotBottom - zeroY) / Math.max(maxNeg, 1);
  } else {
    const negWeight = maxNeg / (maxPos + maxNeg);
    const posRoom = plotHeight * (1 - negWeight) * 0.94;
    const negRoom = plotHeight * negWeight * 0.94;
    zeroY = plotTop + posRoom;
    posScale = posRoom / maxPos;
    negScale = negRoom / maxNeg;
  }
  const yAxisTicks = chartYAxisTicks(maxPos, maxNeg);
  const pnlToPlotY = (value: number) =>
    value >= 0 ? zeroY - value * posScale : zeroY + Math.abs(value) * negScale;
  const barWidth = plotWidth / Math.max(buckets.length, 1);
  const periodLabel =
    period === "month"
      ? `${PNL_MONTHS[month - 1]} ${year}`
      : period === "week" && selectedWeek
        ? selectedWeek.label
        : String(year);
  const tableNoun = period === "month" ? "Week" : period === "week" ? "Day" : "Month";
  const totalNoun = period === "month" ? "Month" : period === "week" ? "Week" : "Year";
  const activeBuckets = buckets.filter((item) => item.count > 0);
  const bucketLabel = (item: (typeof buckets)[number]) =>
    period === "year" ? item.name.replace(` ${year}`, "") : item.name;
  return (
    <section className={styles.view}>
      <div className={styles.pageHead}>
        <div>
          <h1>Summary</h1>
          <p>
            {periodLabel} · {scopedDays.length} trading days · {activeDays.length} with trades
          </p>
        </div>
        <div className={styles.summaryPillStack}>
          <PillSegment
            variant="plain"
            className={styles.periodSwitch}
            layoutId="pnl-summary-desk"
            aria-label="Trade desk"
            value={desk}
            onValueChange={onDesk}
            options={[
              { value: "all", label: "All" },
              { value: "equity", label: "Equity" },
              { value: "options", label: "Options" },
            ]}
          />
          <div className={styles.periodFilter}>
            <PillSegment
              variant="plain"
              className={styles.periodSwitch}
              layoutId="pnl-summary-period"
              aria-label="Performance period"
              value={period}
              onValueChange={setPeriod}
              options={[
                { value: "year", label: "Year" },
                { value: "month", label: "Month" },
                { value: "week", label: "Week" },
              ]}
            />
            <PeriodSelect
              compact
              label={period === "week" ? "Week" : "Month"}
              disabled={period === "year"}
              placeholder="—"
              value={
                period === "year"
                  ? ""
                  : period === "week"
                    ? (selectedWeek?.monday ?? "")
                    : String(month)
              }
              onChange={(next) => {
                if (period === "week") setWeekStart(next);
                else setMonth(Number(next));
              }}
              options={period === "week" ? weekOptions : resolvedMonthOptions}
            />
          </div>
        </div>
      </div>
      <div className={styles.gridKpi}>
        <Kpi
          label="Net P&L"
          value={formatInr(total)}
          sub={(() => {
            const base = `${scopedTrades.length} trade${scopedTrades.length === 1 ? "" : "s"} logged`;
            if (
              (desk === "all" || desk === "equity") &&
              scopedEquityTrades.length &&
              equityPeriodReturnPct != null
            ) {
              return `${base} · ${formatSignedPercent(equityPeriodReturnPct)} equity this ${equityPeriodLabel}`;
            }
            return base;
          })()}
          tone={total}
        />
        <Kpi
          label="Win rate"
          value={formatRate(winRate)}
          sub={`${wins} profit · ${activeDays.length - wins} loss days`}
          extra={
            desk === "all" ? (
              <div className={styles.kpiRates}>
                <div className={styles.kpiRate}>
                  <span>Options</span>
                  <b>{formatRate(optionsWinRate)}</b>
                </div>
                <div className={styles.kpiRate}>
                  <span>Equity</span>
                  <b>{formatRate(equityWinRate)}</b>
                </div>
              </div>
            ) : undefined
          }
        />
        <div className={cx(styles.card, styles.extremes)}>
          <div>
            <div className={styles.kpiLabel}>Best day</div>
            <div className={cx(styles.kpiValue, best ? styles[pnlClass(best.total)] : "")}>
              {best ? formatInr(best.total) : "–"}
            </div>
            <div className={styles.kpiSub}>{best ? longDate(best.date) : "No trades yet"}</div>
          </div>
          <div>
            <div className={styles.kpiLabel}>Worst day</div>
            <div className={cx(styles.kpiValue, worst ? styles[pnlClass(worst.total)] : "")}>
              {worst ? formatInr(worst.total) : "–"}
            </div>
            <div className={styles.kpiSub}>{worst ? longDate(worst.date) : "No trades yet"}</div>
          </div>
        </div>
        <Kpi
          label="Accuracy"
          value={formatRate(accuracy)}
          sub={closedTrades.length ? `${accurateTrades} of ${closedTrades.length} trades profitable` : "No trades yet"}
          tone={accuracy == null || accuracy === 0.5 ? undefined : accuracy - 0.5}
        />
        <Kpi
          label="Average per active day"
          value={average == null ? "–" : formatInr(average)}
          sub="Net P&L ÷ days with trades"
          tone={average ?? undefined}
        />
      </div>
      <div className={cx(styles.grid2, styles.gridCharts)}>
        <div className={styles.card}>
          <h2>
            {period === "week" ? "Daily" : period === "month" ? "Weekly" : "Monthly"} P&L <small>net, {deskLabel}</small>
          </h2>
          <svg
            className={styles.chart}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Monthly P&L chart"
            onMouseLeave={() => onTip(null)}
          >
            <line x1={plotLeft} x2={plotRight} y1={zeroY} y2={zeroY} stroke="var(--line)" strokeWidth="1" />
            {yAxisTicks.map((tick) => {
              const y = pnlToPlotY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={plotLeft}
                    x2={plotRight}
                    y1={y}
                    y2={y}
                    stroke="var(--line)"
                    strokeWidth="1"
                    opacity={tick === 0 ? 1 : 0.35}
                  />
                  <text
                    x={plotLeft - 6}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fontSize="10"
                    fill="var(--muted)"
                  >
                    {formatChartAxisInr(tick)}
                  </text>
                </g>
              );
            })}
            {buckets.map((item, index) => {
              const scaled =
                item.count === 0
                  ? 1
                  : Math.abs(item.total) * (item.total >= 0 ? posScale : negScale);
              const barHeight = Math.max(scaled, item.count ? 2 : 1);
              const x = plotLeft + index * barWidth + barWidth * 0.22;
              const y = item.total >= 0 ? zeroY - barHeight : zeroY;
              return (
                <g
                  key={item.key}
                  className={styles.bar}
                  onMouseMove={(event) => {
                    const tipWidth = 220;
                    const tipHeight = 120;
                    let left = event.clientX + 16;
                    let top = event.clientY + 16;
                    if (left + tipWidth > window.innerWidth - 8) left = event.clientX - tipWidth - 16;
                    if (top + tipHeight > window.innerHeight - 8) top = event.clientY - tipHeight - 16;
                    onTip({
                      x: left,
                      y: top,
                      title: item.name,
                      options: item.options,
                      equity: item.equity,
                      total: item.total,
                      count: item.count,
                    });
                  }}
                >
                  <rect x={plotLeft + index * barWidth} y={plotTop} width={barWidth} height={plotHeight} fill="transparent" />
                  <rect
                    className={styles.fill}
                    x={x}
                    y={y}
                    width={barWidth * 0.56}
                    height={barHeight}
                    rx={4}
                    fill={item.count ? (item.total >= 0 ? "var(--pos)" : "var(--neg)") : "var(--line)"}
                    opacity={item.count ? 1 : 0.5}
                  />
                  <text
                    x={plotLeft + index * barWidth + barWidth / 2}
                    y={height - 4}
                    textAnchor="middle"
                    dominantBaseline="auto"
                    fontSize="11"
                    fill="var(--muted)"
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className={styles.legend}>
            <span><i style={{ background: "var(--pos)" }} />Profit</span>
            <span><i style={{ background: "var(--neg)" }} />Loss</span>
          </div>
        </div>
        <div className={styles.card}>
          <h2>{period === "week" ? "Day by day" : period === "month" ? "Week by week" : "Month by month"}</h2>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>{tableNoun}</th>
                  <th className={styles.num}>Trades</th>
                  <th className={styles.num}>Options</th>
                  <th className={styles.num}>Equity</th>
                  <th className={styles.num}>Total</th>
                </tr>
              </thead>
              <tbody>
                {activeBuckets.map((item) => (
                  <tr key={item.key}>
                    <td>{bucketLabel(item)}</td>
                    <td className={styles.num}>{item.count}</td>
                    <td className={cx(styles.num, styles[pnlClass(item.options)])}>{formatInr(item.options)}</td>
                    <td className={cx(styles.num, styles[pnlClass(item.equity)])}>{formatInr(item.equity)}</td>
                    <td className={cx(styles.num, styles[pnlClass(item.total)])}>
                      <strong>{formatInr(item.total)}</strong>
                    </td>
                  </tr>
                ))}
                <tr className={styles.total}>
                  <td>{totalNoun}</td>
                  <td className={styles.num}>{scopedTrades.length}</td>
                  <td className={cx(styles.num, styles[pnlClass(options)])}>{formatInr(options)}</td>
                  <td className={cx(styles.num, styles[pnlClass(equity)])}>{formatInr(equity)}</td>
                  <td className={cx(styles.num, styles[pnlClass(total)])}>{formatInr(total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <ScopedTradesTable
        year={year}
        holidays={holidays}
        trades={scopedTrades}
        allTrades={allTrades}
        periodLabel={periodLabel}
      />
    </section>
  );
}

function Kpi({
  label,
  value,
  sub,
  detail,
  detailTone,
  extra,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  detail?: string;
  detailTone?: number;
  extra?: ReactNode;
  tone?: number;
}) {
  return (
    <div className={cx(styles.card, extra ? styles.kpiSplit : false)}>
      <div className={styles.kpiMain}>
        <div className={styles.kpiLabel}>{label}</div>
        <div className={cx(styles.kpiValue, tone == null ? "" : styles[pnlClass(tone)])}>{value}</div>
        <div className={styles.kpiSub}>{sub}</div>
        {detail ? (
          <div className={cx(styles.kpiDetail, detailTone == null ? "" : styles[pnlClass(detailTone)])}>
            {detail}
          </div>
        ) : null}
      </div>
      {extra}
    </div>
  );
}

function scopedTradesForFilter(trades: PnlTrade[], outcome: TradeOutcomeFilter) {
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
  year,
  holidays,
  trades,
  allTrades,
  periodLabel,
}: {
  year: number;
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  allTrades: PnlTrade[];
  periodLabel: string;
}) {
  const equityLedger = useMemo(() => buildEquityReturnLedger(allTrades), [allTrades]);
  const [outcome, setOutcome] = useState<TradeOutcomeFilter>("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [outcome, trades]);

  const matching = useMemo(() => scopedTradesForFilter(trades, outcome), [trades, outcome]);
  const pages = Math.max(1, Math.ceil(matching.length / TRADES_PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visible = matching.slice(currentPage * TRADES_PAGE_SIZE, currentPage * TRADES_PAGE_SIZE + TRADES_PAGE_SIZE);

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <h2>
          Trades <small>{periodLabel}</small>
        </h2>
        <div className={styles.tradesHeadTools}>
          <PillSegment
            variant="plain"
            className={styles.tradesFilterSwitch}
            layoutId="pnl-trades-outcome"
            aria-label="Trade outcome"
            value={outcome}
            onValueChange={setOutcome}
            options={[
              { value: "all", label: "All" },
              { value: "win", label: "Win" },
              { value: "loss", label: "Loss", activeTone: "danger" },
            ]}
          />
        </div>
      </div>
      {visible.length ? (
        <>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>Stock Name</th>
                  <th>Entry date</th>
                  <th>Exit date</th>
                  <th className={styles.num}>Days hold</th>
                  <th>Category</th>
                  <th className={styles.num}>P&amp;L</th>
                  <th className={styles.num}>Book / capital</th>
                  <th className={styles.num}>Return</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((trade) => {
                  const book = equityLedger.get(trade.id);
                  const deployed = tradeDeployedCapital(trade);
                  const capitalCell =
                    trade.category === "equity"
                      ? book
                        ? formatInr(book.equityBefore)
                        : "–"
                      : deployed
                        ? formatInr(deployed)
                        : "–";
                  const returnCell = tradeReturnDisplay(trade, equityLedger);
                  const returnTone =
                    trade.category === "equity" ? trade.pnl : trade.capital ? trade.pnl : undefined;
                  return (
                  <tr key={trade.id}>
                    <td>{trade.instrument}</td>
                    <td>{tradeCalendarDate(trade.date)}</td>
                    <td>
                      {isPnlTradeOpen(trade)
                        ? "–"
                        : trade.exitDate
                          ? tradeCalendarDate(trade.exitDate)
                          : tradeCalendarDate(trade.date)}
                    </td>
                    <td className={styles.num}>{tradeHoldDaysDisplay(trade, holidays)}</td>
                    <td>{trade.category === "options" ? "Options" : "Equity"}</td>
                    <td className={cx(styles.num, styles[pnlClass(trade.pnl)])}>
                      <strong>{formatInr(trade.pnl)}</strong>
                    </td>
                    <td className={styles.num}>{capitalCell}</td>
                    <td className={cx(styles.num, returnTone != null ? styles[pnlClass(returnTone)] : undefined)}>
                      {returnCell}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 ? (
            <div className={styles.tablePager}>
              <span className={styles.tablePagerRange}>
                {currentPage * TRADES_PAGE_SIZE + 1}–{Math.min(matching.length, (currentPage + 1) * TRADES_PAGE_SIZE)} of{" "}
                {matching.length}
              </span>
              <div className={styles.tablePagerControls}>
                <button
                  type="button"
                  className={styles.tablePagerBtn}
                  disabled={currentPage === 0}
                  aria-label="Previous page"
                  onClick={() => setPage((value) => Math.max(0, value - 1))}
                >
                  <ChevronLeft size={16} strokeWidth={2} />
                </button>
                <span className={styles.tablePagerCount}>
                  {currentPage + 1} / {pages}
                </span>
                <button
                  type="button"
                  className={styles.tablePagerBtn}
                  disabled={currentPage >= pages - 1}
                  aria-label="Next page"
                  onClick={() => setPage((value) => Math.min(pages - 1, value + 1))}
                >
                  <ChevronRight size={16} strokeWidth={2} />
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className={styles.empty}>
          No{" "}
          {outcome === "all" ? "" : outcome === "win" ? "winning " : "losing "}
          trades in this period ({year})
        </div>
      )}
    </div>
  );
}

function Track({
  year,
  nav,
  holidays,
  trades,
  editingId,
  onYear,
  onNav,
  onOpenDate,
  onEdit,
  onSaveTrade,
  onCancelEdit,
  onDelete,
  onUpdateTrade,
}: {
  year: number;
  nav: Nav;
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  editingId: string | null;
  onYear: (year: number) => void;
  onNav: (nav: Nav) => void;
  onOpenDate: (date: string) => void;
  onEdit: (id: string) => void;
  onSaveTrade: (trade: Omit<PnlTrade, "id" | "date">) => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
  onUpdateTrade: (id: string, patch: Partial<Omit<PnlTrade, "id">>) => void;
}) {
  const crumbs: Array<{ label: string; nav: Nav; current: boolean }> = [
    { label: String(year), nav: EMPTY_NAV, current: !nav.month },
  ];
  if (nav.month) {
    crumbs[0].current = false;
    crumbs.push({
      label: PNL_MONTHS[nav.month - 1],
      nav: { month: nav.month, week: null, date: null },
      current: !nav.week,
    });
  }
  if (nav.month && nav.week) {
    crumbs[1].current = false;
    crumbs.push({
      label: `Week of ${shortDate(nav.week)}`,
      nav: { month: nav.month, week: nav.week, date: null },
      current: !nav.date,
    });
  }
  if (nav.month && nav.week && nav.date) {
    crumbs[2].current = false;
    crumbs.push({ label: longDate(nav.date), nav, current: true });
  }

  return (
    <section className={styles.view}>
      {nav.month ? (
        <nav className={styles.trackBar} aria-label="Trade period">
          <button
            type="button"
            className={styles.trackBack}
            onClick={() => {
              if (nav.date) onNav({ month: nav.month, week: nav.week, date: null });
              else if (nav.week) onNav({ month: nav.month, week: null, date: null });
              else onNav(EMPTY_NAV);
            }}
          >
            <ChevronLeft aria-hidden="true" />
            Back
          </button>
          <div className={styles.crumbs}>
            {crumbs.map((crumb, index) => (
              <span key={crumb.label} className={styles.crumbItem}>
                {index > 0 ? (
                  <ChevronRight className={styles.crumbSep} aria-hidden="true" />
                ) : null}
                <button
                  type="button"
                  className={cx(styles.crumb, crumb.current && styles.crumbCurrent)}
                  aria-current={crumb.current ? "page" : undefined}
                  disabled={crumb.current}
                  onClick={() => onNav(crumb.nav)}
                >
                  {crumb.label}
                </button>
              </span>
            ))}
          </div>
        </nav>
      ) : null}
      {!nav.month ? (
        <YearBoard year={year} holidays={holidays} trades={trades} onYear={onYear} onNav={onNav} />
      ) : null}
      {nav.month && !nav.week ? (
        <WeekTiles year={year} month={nav.month} holidays={holidays} trades={trades} onNav={onNav} />
      ) : null}
      {nav.month && nav.week && !nav.date ? (
        <DayTiles year={year} month={nav.month} week={nav.week} holidays={holidays} trades={trades} onNav={onNav} />
      ) : null}
      {nav.date ? (
        <DayDetail
          date={nav.date}
          holidays={holidays}
          allTrades={trades}
          editingId={editingId}
          onOpenDate={onOpenDate}
          onEdit={onEdit}
          onSave={onSaveTrade}
          onCancel={onCancelEdit}
          onDelete={onDelete}
          onUpdateTrade={onUpdateTrade}
        />
      ) : null}
    </section>
  );
}

function YearBoard({
  year,
  holidays,
  trades,
  onYear,
  onNav,
}: {
  year: number;
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  onYear: (year: number) => void;
  onNav: (nav: Nav) => void;
}) {
  const days = tradingDaysOf(year, holidays);
  const yearTrades = tradesIn(trades, days);
  const total = sumPnl(yearTrades);
  const closed = new Map(holidays.map((holiday) => [holiday.date, holiday.name]));
  const today = toYmd(new Date());
  return (
    <>
      <div className={styles.ycToolbar}>
        <div className={styles.yrNav}>
          <button type="button" aria-label="Previous year" onClick={() => onYear(year - 1)}>‹</button>
          <div className={styles.yrTitle}>{year}</div>
          <button type="button" aria-label="Next year" onClick={() => onYear(year + 1)}>›</button>
        </div>
        <div className={styles.ycStats}>
          <div className={styles.ycStat}>
            <div className={styles.lbl}>Year stats</div>
            <div className={cx(styles.val, yearTrades.length ? styles[pnlClass(total)] : styles.muted)}>
              {yearTrades.length ? formatInr(total) : "–"}
            </div>
          </div>
          <div className={styles.ycStat}>
            <div className={styles.lbl}>Trades this year</div>
            <div className={styles.val}>{yearTrades.length}</div>
          </div>
        </div>
      </div>
      <div className={styles.ycGrid}>
        {PNL_MONTHS.map((name, index) => {
          const month = index + 1;
          const monthDays = days.filter((date) => Number(date.slice(5, 7)) === month);
          const monthTrades = tradesIn(trades, monthDays);
          const monthTotal = sumPnl(monthTrades);
          const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
          const dim = new Date(year, month, 0).getDate();
          const cells: ReactNode[] = [];
          for (let blank = 0; blank < offset; blank += 1) {
            cells.push(<span key={`off-${blank}`} className={cx(styles.yc, styles.ycOff)} />);
          }
          for (let day = 1; day <= dim; day += 1) {
            const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const weekday = parseYmd(key).getDay();
            const isToday = key === today;
            if (weekday === 0 || weekday === 6) {
              cells.push(
                <span
                  key={key}
                  className={cx(styles.yc, styles.ycWk, isToday && styles.ycToday)}
                  aria-current={isToday ? "date" : undefined}
                  title={isToday ? "Today" : undefined}
                >
                  {day}
                </span>
              );
              continue;
            }
            if (closed.has(key)) {
              cells.push(
                <span
                  key={key}
                  className={cx(styles.yc, styles.ycHol, isToday && styles.ycToday)}
                  title={isToday ? `Today · ${closed.get(key)}` : closed.get(key)}
                  aria-current={isToday ? "date" : undefined}
                >
                  {day}
                </span>
              );
              continue;
            }
            const dayTrades = tradesOn(trades, key);
            const dayTotal = sumPnl(dayTrades);
            cells.push(
              <button
                key={key}
                type="button"
                className={cx(
                  styles.yc,
                  isToday && styles.ycToday,
                  dayTrades.length ? (dayTotal >= 0 ? styles.ycWin : styles.ycLoss) : ""
                )}
                aria-current={isToday ? "date" : undefined}
                title={`${isToday ? "Today · " : ""}${longDate(key)}${dayTrades.length ? ` · ${formatInr(dayTotal)}` : ""}`}
                onClick={() => onNav({ month, week: mondayOf(key), date: key })}
              >
                {day}
              </button>
            );
          }
          const active = monthDays.filter((date) => tradesOn(trades, date).length);
          const profitDays = active.filter((date) => sumPnl(tradesOn(trades, date)) >= 0).length;
          const winPct = active.length ? (profitDays / active.length) * 100 : 0;
          return (
            <div key={name} className={styles.mc}>
              <div className={styles.mcHead}>
                <button
                  type="button"
                  className={styles.mcName}
                  onClick={() => onNav({ month, week: null, date: null })}
                >
                  {name}
                </button>
                <span className={cx(styles.mcTotal, monthTrades.length ? styles[pnlClass(monthTotal)] : styles.muted)}>
                  {monthTrades.length ? formatInr(monthTotal) : ""}
                </span>
              </div>
              <div className={styles.mcDow}>
                {["M", "T", "W", "T", "F", "S", "S"].map((label, dow) => (
                  <span key={`${name}-${dow}`}>{label}</span>
                ))}
              </div>
              <div className={styles.mcDays}>{cells}</div>
              <div className={styles.mcFoot}>
                {monthTrades.length ? (
                  <>
                    <div className={styles.mcFootRow}>
                      <span>{active.length} active day{active.length === 1 ? "" : "s"}</span>
                      <span>{monthTrades.length} trade{monthTrades.length === 1 ? "" : "s"}</span>
                    </div>
                    <div className={styles.mcBar}>
                      <i className={styles.mcBarWin} style={{ width: `${winPct}%` }} />
                      <i className={styles.mcBarLoss} style={{ width: `${100 - winPct}%` }} />
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: "center", padding: "4px 0" }}>No closed trades</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function weeksOfMonth(year: number, month: number, holidays: MarketHoliday[]) {
  const days = tradingDaysOf(year, holidays).filter((date) => Number(date.slice(5, 7)) === month);
  const groups = new Map<string, string[]>();
  for (const day of days) {
    const monday = mondayOf(day);
    const list = groups.get(monday) ?? [];
    list.push(day);
    groups.set(monday, list);
  }
  return [...groups.entries()].map(([monday, dates]) => ({ monday, days: dates }));
}

function WeekTiles({
  year,
  month,
  holidays,
  trades,
  onNav,
}: {
  year: number;
  month: number;
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  onNav: (nav: Nav) => void;
}) {
  return (
    <div className={styles.tiles}>
      {weeksOfMonth(year, month, holidays).map((week, index) => {
        const weekTrades = tradesIn(trades, week.days);
        return (
          <Tile
            key={week.monday}
            name={`Week ${index + 1}`}
            sub={`${shortDate(week.monday)} – ${shortDate(addDays(week.monday, 6))} · ${week.days.length} trading days`}
            total={sumPnl(weekTrades)}
            count={weekTrades.length}
            onClick={() => onNav({ month, week: week.monday, date: null })}
          />
        );
      })}
    </div>
  );
}

function DayTiles({
  year,
  month,
  week,
  holidays,
  trades,
  onNav,
}: {
  year: number;
  month: number;
  week: string;
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  onNav: (nav: Nav) => void;
}) {
  const match = weeksOfMonth(year, month, holidays).find((item) => item.monday === week);
  return (
    <div className={styles.tiles}>
      {(match?.days ?? []).map((date) => {
        const count = dayViewTradeCount(trades, date);
        const dayClosed = closedTradesOn(trades, date);
        return (
          <Tile
            key={date}
            name={longDate(date)}
            sub={`${count} trade${count === 1 ? "" : "s"}`}
            total={sumPnl(dayClosed)}
            count={count}
            onClick={() => onNav({ month, week, date })}
          />
        );
      })}
    </div>
  );
}

function Tile({
  name,
  sub,
  total,
  count,
  onClick,
}: {
  name: string;
  sub: string;
  total: number;
  count: number;
  onClick: () => void;
}) {
  return (
    <button type="button" className={styles.tile} onClick={onClick}>
      <div className={styles.tileName}>{name}</div>
      <div className={styles.tileSub}>{sub}</div>
      {count ? (
        <div className={cx(styles.tileAmt, styles[pnlClass(total)])}>{formatInr(total)}</div>
      ) : (
        <div className={cx(styles.tileAmt, styles.tileNone)}>No trades yet</div>
      )}
    </button>
  );
}

function adjacentTradingDay(date: string, holidays: MarketHoliday[], direction: -1 | 1) {
  const closed = new Set(holidays.map((holiday) => holiday.date));
  const first = `${PNL_TRACKER_YEARS[0]}-01-01`;
  const last = `${PNL_TRACKER_YEARS[PNL_TRACKER_YEARS.length - 1]}-12-31`;
  let cursor = addDays(date, direction);
  while (cursor >= first && cursor <= last) {
    const weekday = parseYmd(cursor).getDay();
    if (weekday !== 0 && weekday !== 6 && !closed.has(cursor)) return cursor;
    cursor = addDays(cursor, direction);
  }
  return null;
}

type SortKey =
  | "category"
  | "instrument"
  | "entryPrice"
  | "exitPrice"
  | "deployedCapital"
  | "pnl"
  | "capital"
  | "return"
  | "result"
  | "holdDays";

type OpenSortKey =
  | "category"
  | "instrument"
  | "quantity"
  | "entryPrice"
  | "exitPrice"
  | "capital"
  | "days";

const OPEN_SORT_COLUMNS: { key: OpenSortKey; label: string; numeric?: boolean }[] = [
  { key: "category", label: "Category" },
  { key: "instrument", label: "Stock Name" },
  { key: "quantity", label: "Qty", numeric: true },
  { key: "entryPrice", label: "Entry (₹)", numeric: true },
  { key: "exitPrice", label: "Exit (₹)", numeric: true },
  { key: "capital", label: "Capital (₹)", numeric: true },
  { key: "days", label: "Days", numeric: true },
];

const SORT_COLUMNS: { key: SortKey; label: string }[] = [
  { key: "category", label: "Category" },
  { key: "instrument", label: "Stock Name" },
  { key: "entryPrice", label: "Entry (₹)" },
  { key: "exitPrice", label: "Exit (₹)" },
  { key: "deployedCapital", label: "Capital (₹)" },
  { key: "pnl", label: "P&L" },
  { key: "capital", label: "Book / cap" },
  { key: "return", label: "Return" },
  { key: "result", label: "Result" },
  { key: "holdDays", label: "Hold (days)" },
];

function SortButton<K extends string>({
  label,
  column,
  sort,
  onSort,
}: {
  label: string;
  column: K;
  sort: { key: K; dir: "asc" | "desc" };
  onSort: (key: K) => void;
}) {
  const active = sort.key === column;
  return (
    <button type="button" className={styles.sortBtn} onClick={() => onSort(column)}>
      {label}
      <span aria-hidden="true">{active ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
    </button>
  );
}

const NUM_SORT_COLUMNS = new Set<SortKey>([
  "entryPrice",
  "exitPrice",
  "deployedCapital",
  "pnl",
  "capital",
  "return",
  "holdDays",
]);

function SortHeader<K extends string>(props: {
  label: string;
  column: K;
  sort: { key: K; dir: "asc" | "desc" };
  onSort: (key: K) => void;
  numeric?: boolean;
}) {
  const active = props.sort.key === props.column;
  const { numeric, ...sortProps } = props;
  return (
    <th
      className={numeric ? styles.num : undefined}
      aria-sort={active ? (props.sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <SortButton {...sortProps} />
    </th>
  );
}

function DayDetail({
  date,
  holidays,
  allTrades,
  editingId,
  onOpenDate,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  onUpdateTrade,
}: {
  date: string;
  holidays: MarketHoliday[];
  allTrades: PnlTrade[];
  editingId: string | null;
  onOpenDate: (date: string) => void;
  onEdit: (id: string) => void;
  onSave: (trade: Omit<PnlTrade, "id" | "date">) => void;
  onCancel: () => void;
  onDelete: (id: string) => void;
  onUpdateTrade: (id: string, patch: Partial<Omit<PnlTrade, "id">>) => void;
}) {
  const editing = allTrades.find((trade) => trade.id === editingId) ?? null;
  const openTrades = useMemo(
    () => openTradesAsOf(allTrades, date),
    [allTrades, date]
  );
  const closedTrades = useMemo(
    () => closedTradesOn(allTrades, date),
    [allTrades, date]
  );
  const closedLegCapitalTotal = useMemo(
    () =>
      closedTrades.reduce((sum, trade) => {
        const capital = deployedCapitalFromLegs(trade.quantity, trade.entryPrice);
        return capital != null && capital > 0 ? sum + capital : sum;
      }, 0),
    [closedTrades]
  );
  const previous = adjacentTradingDay(date, holidays, -1);
  const next = adjacentTradingDay(date, holidays, 1);
  const total = sumPnl(closedTrades);
  const capitalInvested = useMemo(
    () => sumCapitalDeployed([...openTrades, ...closedTrades]),
    [openTrades, closedTrades]
  );
  const deployedPnl = sumPnlOnDeployedCapital(closedTrades);
  const equityLedger = useMemo(() => buildEquityReturnLedger(allTrades), [allTrades]);
  const dayEquityTrades = useMemo(
    () => closedTrades.filter((trade) => trade.category === "equity"),
    [closedTrades]
  );
  const equityDayReturnPct = equityScopedPeriodReturnPct(allTrades, dayEquityTrades);
  const [category, setCategory] = useState<PnlCategory>(editing?.category ?? "equity");
  const [instrument, setInstrument] = useState(editing && editing.instrument !== "–" ? editing.instrument : "");
  const [quantity, setQuantity] = useState(editing?.quantity ? String(editing.quantity) : "");
  const [entryPrice, setEntryPrice] = useState(editing?.entryPrice ? String(editing.entryPrice) : "");
  const [exitPriceInput, setExitPriceInput] = useState(
    editing?.exitPrice != null && editing.exitPrice >= 0 ? String(editing.exitPrice) : ""
  );
  const [entryDateInput, setEntryDateInput] = useState(editing?.date ?? date);
  const [exitDateInput, setExitDateInput] = useState(
    editing?.exitDate ?? toYmd(new Date())
  );
  const [error, setError] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "instrument", dir: "asc" });
  const [openSort, setOpenSort] = useState<{ key: OpenSortKey; dir: "asc" | "desc" }>({
    key: "instrument",
    dir: "asc",
  });
  const qtyN = parseLegInput(quantity);
  const entryN = parseLegInput(entryPrice);
  const computedCapital = deployedCapitalFromLegs(qtyN, entryN);

  useEffect(() => {
    setCategory(editing?.category ?? "equity");
    setInstrument(editing && editing.instrument !== "–" ? editing.instrument : "");
    setQuantity(editing?.quantity ? String(editing.quantity) : "");
    setEntryPrice(editing?.entryPrice ? String(editing.entryPrice) : "");
    setExitPriceInput(
      editing?.exitPrice != null && editing.exitPrice >= 0 ? String(editing.exitPrice) : ""
    );
    setEntryDateInput(editing?.date ?? date);
    setExitDateInput(editing?.exitDate ?? toYmd(new Date()));
    setError("");
  }, [editing, date]);

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir:
              key === "entryPrice" ||
              key === "exitPrice" ||
              key === "pnl" ||
              key === "capital" ||
              key === "return" ||
              key === "holdDays" ||
              key === "result"
                ? "desc"
                : "asc",
          }
    );
  }

  function toggleOpenSort(key: OpenSortKey) {
    setOpenSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir:
              key === "quantity" ||
              key === "entryPrice" ||
              key === "exitPrice" ||
              key === "capital" ||
              key === "days"
                ? "desc"
                : "asc",
          }
    );
  }

  function closeOpenTrade(trade: PnlTrade, exitPrice: number) {
    const amount = pnlFromLegs(trade.quantity, trade.entryPrice, exitPrice);
    if (amount == null) return;
    const deployed = tradeDeployedCapital(trade) ?? trade.capital;
    onUpdateTrade(trade.id, {
      category: trade.category,
      instrument: trade.instrument,
      pnl: amount,
      note: trade.note,
      capital: deployed,
      quantity: trade.quantity,
      entryPrice: trade.entryPrice,
      exitPrice,
      exitDate: date,
    });
  }

  const sortedClosedTrades = useMemo(() => {
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...closedTrades].sort((left, right) => {
      const value = (trade: PnlTrade) => {
        if (sort.key === "category") return trade.category;
        if (sort.key === "instrument") return trade.instrument.toLowerCase();
        if (sort.key === "entryPrice") return trade.entryPrice;
        if (sort.key === "exitPrice") return trade.exitPrice;
        if (sort.key === "deployedCapital") return deployedCapitalFromLegs(trade.quantity, trade.entryPrice);
        if (sort.key === "pnl") return trade.pnl;
        if (sort.key === "capital") {
          if (trade.category === "equity") return equityLedger.get(trade.id)?.equityBefore ?? null;
          return tradeDeployedCapital(trade);
        }
        if (sort.key === "return") {
          if (trade.category === "equity") return equityLedger.get(trade.id)?.tradeReturnPct ?? null;
          const deployed = tradeDeployedCapital(trade);
          return deployed ? trade.pnl / deployed : null;
        }
        if (sort.key === "result") return trade.pnl;
        if (sort.key === "holdDays") return pnlTradeHoldDays(trade, holidays);
        return trade.instrument.toLowerCase();
      };
      const a = value(left);
      const b = value(right);
      if (a == null && b == null) return 0;
      if (a == null || a === "") return 1;
      if (b == null || b === "") return -1;
      if (typeof a === "number" && typeof b === "number") return (a - b) * direction;
      return String(a).localeCompare(String(b)) * direction;
    });
  }, [sort, closedTrades, equityLedger, holidays]);

  const sortedOpenTrades = useMemo(() => {
    const direction = openSort.dir === "asc" ? 1 : -1;
    return [...openTrades].sort((left, right) => {
      const value = (trade: PnlTrade) => {
        if (openSort.key === "category") return trade.category;
        if (openSort.key === "instrument") return trade.instrument.toLowerCase();
        if (openSort.key === "quantity") return trade.quantity;
        if (openSort.key === "entryPrice") return trade.entryPrice;
        if (openSort.key === "exitPrice") return trade.exitPrice;
        if (openSort.key === "capital") return tradeDeployedCapital(trade);
        if (openSort.key === "days") return tradingDaysOpenCount(trade.date, date, holidays);
        return trade.instrument.toLowerCase();
      };
      const a = value(left);
      const b = value(right);
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      if (typeof a === "number" && typeof b === "number") return (a - b) * direction;
      return String(a).localeCompare(String(b)) * direction;
    });
  }, [openTrades, openSort, date, holidays]);

  function save() {
    if (qtyN == null || entryN == null) {
      setError("Enter quantity and entry price");
      return;
    }
    const deployed = computedCapital;
    if (deployed == null) {
      setError("Check quantity and entry price");
      return;
    }

    if (editing) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDateInput)) {
        setError("Enter a valid entry date");
        return;
      }
      const exitRaw = exitPriceInput.trim();
      const exitN = exitRaw === "" ? null : parseLegInput(exitPriceInput, true);
      if (exitRaw !== "" && exitN == null) {
        setError("Check exit price");
        return;
      }
      if (exitDateInput && !/^\d{4}-\d{2}-\d{2}$/.test(exitDateInput)) {
        setError("Enter a valid exit date");
        return;
      }
      if (exitN != null) {
        let resolvedExitDate = exitDateInput.trim() || editing.exitDate || date;
        if (resolvedExitDate < entryDateInput) {
          setError("Exit date cannot be before entry date");
          return;
        }
        const amount = pnlFromLegs(qtyN, entryN, exitN);
        if (amount == null) {
          setError("Check entry and exit price");
          return;
        }
        onUpdateTrade(editing.id, {
          date: entryDateInput,
          category,
          instrument: instrument.trim() || "–",
          pnl: amount,
          note: editing.note ?? "",
          capital: deployed,
          quantity: qtyN,
          entryPrice: entryN,
          exitPrice: exitN,
          exitDate: resolvedExitDate,
        });
        return;
      }
      onUpdateTrade(editing.id, {
        date: entryDateInput,
        category,
        instrument: instrument.trim() || "–",
        pnl: 0,
        note: editing.note ?? "",
        capital: deployed,
        quantity: qtyN,
        entryPrice: entryN,
        exitPrice: null,
        exitDate: null,
      });
      return;
    }

    const exitRaw = exitPriceInput.trim();
    const exitN = exitRaw === "" ? null : parseLegInput(exitPriceInput, true);
    if (exitRaw !== "" && exitN == null) {
      setError("Check exit price");
      return;
    }

    if (exitN != null) {
      const amount = pnlFromLegs(qtyN, entryN, exitN);
      if (amount == null) {
        setError("Check entry and exit price");
        return;
      }
      onSave({
        category,
        instrument: instrument.trim() || "–",
        pnl: amount,
        note: "",
        capital: deployed,
        quantity: qtyN,
        entryPrice: entryN,
        exitPrice: exitN,
        exitDate: date,
      });
    } else {
      onSave({
        category,
        instrument: instrument.trim() || "–",
        pnl: 0,
        note: "",
        capital: deployed,
        quantity: qtyN,
        entryPrice: entryN,
        exitPrice: null,
        exitDate: null,
      });
    }
    setInstrument("");
    setQuantity("");
    setEntryPrice("");
    setExitPriceInput("");
  }

  function handleTradeFormSubmit(event: FormEvent) {
    event.preventDefault();
    save();
  }

  const categoryToggle = (
    <div
      className={styles.catToggle}
      data-category={category}
      role="group"
      aria-label="Category"
    >
      <span className={styles.catToggleThumb} aria-hidden="true" />
      <button
        type="button"
        aria-pressed={category === "options"}
        onClick={() => setCategory("options")}
      >
        Options
      </button>
      <button
        type="button"
        aria-pressed={category === "equity"}
        onClick={() => setCategory("equity")}
      >
        Equity
      </button>
    </div>
  );

  const addTradeFormFields = (
    <>
      <div className={styles.dayFormSlot}>
        <span className={styles.dayFormLabel}>Category</span>
        {categoryToggle}
      </div>
      <label>
        Stock Name
        <input
          type="text"
          value={instrument}
          placeholder="e.g. NIFTY 25600 CE"
          onChange={(event) => setInstrument(event.target.value)}
        />
      </label>
      <label>
        Qty
        <input
          type="number"
          step="any"
          min="0"
          value={quantity}
          placeholder="Shares / lots"
          onChange={(event) => setQuantity(event.target.value)}
        />
      </label>
      <label>
        Entry (₹)
        <input
          type="number"
          step="0.01"
          min="0"
          value={entryPrice}
          placeholder="Per unit"
          onChange={(event) => setEntryPrice(event.target.value)}
        />
      </label>
      <label>
        Exit (₹)
        <input
          type="number"
          step="0.01"
          min="0"
          value={exitPriceInput}
          placeholder="Optional"
          onChange={(event) => setExitPriceInput(event.target.value)}
        />
      </label>
      <div className={cx(styles.dayFormSlot, styles.dayFormSubmit)}>
        <span className={styles.dayFormLabel} aria-hidden="true">
          {"\u00a0"}
        </span>
        <div className={styles.dayActions}>
          <button
            type="submit"
            className={cx(styles.btn, styles.dayFormAddBtn)}
            aria-label="Add trade"
          >
            <Plus className={styles.dayFormAddIcon} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error ? <p className={styles.dayError}>{error}</p> : null}
    </>
  );

  const editTradeFormFields = (
    <>
      <div className={styles.tradeEditField}>
        <span className={styles.tradeEditLabel}>Category</span>
        <div className={styles.tradeEditCatWrap}>{categoryToggle}</div>
      </div>
      <div className={styles.tradeEditRow}>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Stock Name</span>
          <input
            type="text"
            value={instrument}
            onChange={(event) => setInstrument(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Qty</span>
          <input
            type="number"
            step="any"
            min="0"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
      </div>
      <div className={styles.tradeEditRow}>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Entry (₹)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            value={entryPrice}
            onChange={(event) => setEntryPrice(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Exit (₹)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            value={exitPriceInput}
            onChange={(event) => setExitPriceInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
      </div>
      <div className={styles.tradeEditRow}>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Entry date</span>
          <input
            type="date"
            value={entryDateInput}
            onChange={(event) => setEntryDateInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
        <label className={styles.tradeEditField}>
          <span className={styles.tradeEditLabel}>Exit date</span>
          <input
            type="date"
            value={exitDateInput}
            onChange={(event) => setExitDateInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
        </label>
      </div>
      {error ? <p className={styles.dayError}>{error}</p> : null}
      <div className={styles.tradeEditFooter}>
        <button type="button" className={cx(styles.btn, styles.ghost)} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={styles.btn} aria-label="Save changes">
          Save changes
        </button>
      </div>
    </>
  );

  return (
    <div className={styles.dayPage}>
      <div className={styles.dayStrip}>
        <div className={styles.dayStats}>
          <div className={styles.dayStat}>
            <span>Day total</span>
            <strong className={closedTrades.length ? styles[pnlClass(total)] : undefined}>
              {closedTrades.length ? formatInr(total) : "–"}
            </strong>
          </div>
          <div className={styles.dayStat}>
            <span>Options</span>
            <strong className={styles[pnlClass(sumPnl(closedTrades, "options"))]}>
              {formatInr(sumPnl(closedTrades, "options"))}
            </strong>
          </div>
          <div className={styles.dayStat}>
            <span>Equity</span>
            <strong className={styles[pnlClass(sumPnl(closedTrades, "equity"))]}>
              {formatInr(sumPnl(closedTrades, "equity"))}
            </strong>
          </div>
          <div className={styles.dayStat}>
            <span>Capital invested</span>
            <strong>{capitalInvested > 0 ? formatInr(capitalInvested) : "–"}</strong>
          </div>
          <div className={styles.dayStat}>
            <span>{dayEquityTrades.length ? "Equity book return" : "Return on capital"}</span>
            <strong
              className={
                dayEquityTrades.length
                  ? styles[pnlClass(sumPnl(dayEquityTrades))]
                  : capitalInvested > 0
                    ? styles[pnlClass(deployedPnl)]
                    : undefined
              }
            >
              {dayEquityTrades.length
                ? equityDayReturnPct == null
                  ? "–"
                  : formatSignedPercent(equityDayReturnPct)
                : returnLabel(deployedPnl, capitalInvested)}
            </strong>
          </div>
        </div>
        <div className={styles.dayWhen} role="group" aria-label="Change trading day">
          <button
            type="button"
            className={styles.dayStep}
            aria-label={previous ? `Previous trading day, ${longDate(previous)}` : "Previous trading day"}
            title={previous ? longDate(previous) : undefined}
            disabled={!previous}
            onClick={() => previous && onOpenDate(previous)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <div className={styles.dayWhenLabel}>
            <span>Trading day</span>
            <strong>{longDate(date)}</strong>
          </div>
          <button
            type="button"
            className={styles.dayStep}
            aria-label={next ? `Next trading day, ${longDate(next)}` : "Next trading day"}
            title={next ? longDate(next) : undefined}
            disabled={!next}
            onClick={() => next && onOpenDate(next)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
      {!editing ? (
        <form id={DAY_TRADE_FORM_ID} className={styles.dayForm} onSubmit={handleTradeFormSubmit}>
          {addTradeFormFields}
        </form>
      ) : null}
      <Dialog
        open={editing != null}
        onOpenChange={(open) => {
          if (!open) onCancel();
        }}
      >
        <DialogContent showCloseButton className={cx(styles.root, styles.tradeEditDialog)}>
          <DialogHeader className={styles.tradeEditDialogHead}>
            <DialogTitle className={styles.tradeEditTitle}>Edit trade</DialogTitle>
          </DialogHeader>
          <form className={styles.tradeEditForm} onSubmit={handleTradeFormSubmit} aria-label="Edit trade">
            {editTradeFormFields}
          </form>
        </DialogContent>
      </Dialog>
      <div className={styles.card}>
        <h2>
          Open trades <small>{openTrades.length ? `${openTrades.length} open` : "Still in market"}</small>
        </h2>
        <div className={styles.tableWrap}>
          <div className={styles.mobileSort} role="group" aria-label="Sort open trades">
            {OPEN_SORT_COLUMNS.map((column) => (
              <SortButton
                key={column.key}
                label={column.label}
                column={column.key}
                sort={openSort}
                onSort={toggleOpenSort}
              />
            ))}
          </div>
          <table className={cx(styles.dayTable, styles.dayTableOpen)}>
            <colgroup>
              {OPEN_SORT_COLUMNS.map((column) => (
                <col key={column.key} className={styles.dayCol} />
              ))}
              <col className={styles.dayColAction} />
            </colgroup>
            <thead>
              <tr>
                {OPEN_SORT_COLUMNS.map((column) => (
                  <SortHeader
                    key={column.key}
                    label={column.label}
                    column={column.key}
                    sort={openSort}
                    onSort={toggleOpenSort}
                    numeric={column.numeric}
                  />
                ))}
                <th className={styles.actionCol}>Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedOpenTrades.length ? (
                sortedOpenTrades.map((trade) => (
                  <OpenTradeRow
                    key={trade.id}
                    trade={trade}
                    date={date}
                    holidays={holidays}
                    editingId={editingId}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onClose={closeOpenTrade}
                  />
                ))
              ) : (
                <tr>
                  <td colSpan={8} className={styles.dayEmpty}>
                    No open trades for this day.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className={styles.card}>
        <h2>
          Closed trades <small>{closedTrades.length} closed</small>
        </h2>
        {closedTrades.length ? (
          <div className={styles.tableWrap}>
            <div className={styles.mobileSort} role="group" aria-label="Sort trades">
              {SORT_COLUMNS.map((column) => (
                <SortButton key={column.key} label={column.label} column={column.key} sort={sort} onSort={toggleSort} />
              ))}
            </div>
            <table className={cx(styles.dayTable, styles.dayTableClosed)}>
              <colgroup>
                {SORT_COLUMNS.map((column) => (
                  <col key={column.key} className={styles.dayCol} />
                ))}
                <col className={styles.dayColAction} />
              </colgroup>
              <thead>
                <tr>
                  {SORT_COLUMNS.map((column) => (
                    <SortHeader
                      key={column.key}
                      label={column.label}
                      column={column.key}
                      sort={sort}
                      onSort={toggleSort}
                      numeric={NUM_SORT_COLUMNS.has(column.key)}
                    />
                  ))}
                  <th className={styles.actionCol}>Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedClosedTrades.map((trade) => (
                  <tr key={trade.id} className={trade.id === editingId ? styles.editing : undefined}>
                    <td data-label="Category">
                      <span className={styles.chip}>{trade.category === "options" ? "Options" : "Equity"}</span>
                    </td>
                    <td data-label="Stock Name">{trade.instrument}</td>
                    <td data-label="Entry" className={styles.num}>
                      {trade.entryPrice != null && trade.entryPrice > 0 ? formatInr(trade.entryPrice) : "–"}
                    </td>
                    <td data-label="Exit" className={styles.num}>
                      {trade.exitPrice != null && trade.exitPrice >= 0 ? formatInr(trade.exitPrice) : "–"}
                    </td>
                    <td data-label="Capital (₹)" className={styles.num}>
                      {(() => {
                        const legCapital = deployedCapitalFromLegs(trade.quantity, trade.entryPrice);
                        return legCapital != null ? formatInr(legCapital) : "–";
                      })()}
                    </td>
                    <td data-label="P&L" className={cx(styles.num, styles[pnlClass(trade.pnl)])}>
                      <strong>{formatInr(trade.pnl)}</strong>
                    </td>
                    <td data-label="Book / cap" className={styles.num}>
                      {trade.category === "equity"
                        ? equityLedger.get(trade.id)
                          ? formatInr(equityLedger.get(trade.id)!.equityBefore)
                          : "–"
                        : (() => {
                            const deployed = tradeDeployedCapital(trade);
                            return deployed ? formatInr(deployed) : "–";
                          })()}
                    </td>
                    <td
                      data-label="Return"
                      className={cx(
                        styles.num,
                        trade.category === "equity" || trade.capital ? styles[pnlClass(trade.pnl)] : undefined
                      )}
                    >
                      {tradeReturnDisplay(trade, equityLedger)}
                    </td>
                    <td data-label="Result">
                      <span
                        className={cx(
                          styles.chip,
                          tradeResult(trade.pnl) === "win"
                            ? styles.chipPos
                            : tradeResult(trade.pnl) === "loss"
                              ? styles.chipNeg
                              : undefined
                        )}
                      >
                        {tradeResultLabel(trade.pnl)}
                      </span>
                    </td>
                    <td data-label="Hold (days)" className={styles.num}>
                      {(() => {
                        const hold = pnlTradeHoldDays(trade, holidays);
                        return hold != null ? hold : "–";
                      })()}
                    </td>
                    <td data-label="Action" className={styles.actionCol}>
                      <div className={styles.actions}>
                        <button type="button" className={cx(styles.btn, styles.iconBtn, styles.ghost)} aria-label="Edit trade" onClick={() => onEdit(trade.id)}>
                          <Pencil aria-hidden="true" />
                        </button>
                        <button type="button" className={cx(styles.btn, styles.iconBtn, styles.danger)} aria-label="Delete trade" onClick={() => onDelete(trade.id)}>
                          <Trash2 aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                <tr className={styles.total}>
                  <td data-label="Total">Total</td>
                  <td className={styles.totalRest} aria-hidden="true" />
                  <td className={styles.totalRest} aria-hidden="true" />
                  <td className={styles.totalRest} aria-hidden="true" />
                  <td data-label="Capital (₹)" className={cx(styles.num, styles.totalRest)}>
                    {closedLegCapitalTotal > 0 ? formatInr(closedLegCapitalTotal) : "–"}
                  </td>
                  <td data-label="P&L" className={cx(styles.num, styles[pnlClass(total)])}>
                    {formatInr(total)}
                  </td>
                  <td data-label="Book / cap" className={cx(styles.num, styles.totalRest)}>
                    {capitalInvested > 0 ? formatInr(capitalInvested) : "–"}
                  </td>
                  <td
                    data-label="Return"
                    className={cx(
                      styles.num,
                      styles.totalRest,
                      dayEquityTrades.length
                        ? styles[pnlClass(sumPnl(dayEquityTrades))]
                        : capitalInvested > 0
                          ? styles[pnlClass(deployedPnl)]
                          : undefined
                    )}
                  >
                    {dayEquityTrades.length
                      ? equityDayReturnPct == null
                        ? "–"
                        : formatSignedPercent(equityDayReturnPct)
                      : returnLabel(deployedPnl, capitalInvested)}
                  </td>
                  <td className={styles.totalRest} aria-hidden="true" />
                  <td data-label="Hold (days)" className={cx(styles.num, styles.totalRest)} aria-hidden="true">
                    –
                  </td>
                  <td className={cx(styles.actionCol, styles.totalRest)} aria-hidden="true" />
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.dayEmpty}>No closed trades for {longDate(date)}.</div>
        )}
      </div>
    </div>
  );
}

function Holidays({
  holidays,
  trades,
  onAdd,
  onRemove,
  onReset,
}: {
  holidays: MarketHoliday[];
  trades: PnlTrade[];
  onAdd: (holiday: MarketHoliday) => void;
  onRemove: (date: string) => void;
  onReset: () => void;
}) {
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const sorted = [...holidays].sort((left, right) => left.date.localeCompare(right.date));

  function exportCsv() {
    const lines = ["Date,Day,Category,Stock Name,PnL (INR)"];
    [...trades]
      .sort((left, right) => left.date.localeCompare(right.date))
      .forEach((trade) => {
        lines.push(
          `${trade.date},${PNL_DAYS[parseYmd(trade.date).getDay()]},${trade.category},"${trade.instrument.replace(/"/g, '""')}",${trade.pnl}`
        );
      });
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pnl-trades.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section className={styles.view}>
      <div className={styles.pageHead}>
        <div>
          <h1>Holidays & data</h1>
          <p>Market holidays are skipped automatically when building trading days.</p>
        </div>
      </div>
      <div className={styles.card}>
        <h2>Market holidays</h2>
        <div className={cx(styles.row, styles.holidayForm)}>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <input
            className={styles.holidayName}
            type="text"
            value={name}
            placeholder="Holiday name"
            onChange={(event) => setName(event.target.value)}
          />
          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              if (!date) return;
              onAdd({ date, name: name.trim() || "Holiday" });
              setDate("");
              setName("");
            }}
          >
            Add holiday
          </button>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Day</th>
                <th>Holiday</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.length ? (
                sorted.map((holiday) => (
                  <tr key={holiday.date}>
                    <td>{longDate(holiday.date)}</td>
                    <td>{PNL_DAYS[parseYmd(holiday.date).getDay()]}</td>
                    <td>{holiday.name}</td>
                    <td className={styles.num}>
                      <button
                        type="button"
                        className={cx(styles.btn, styles.sm, styles.danger)}
                        onClick={() => onRemove(holiday.date)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className={styles.empty} colSpan={4}>
                    No holidays added
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className={styles.hint}>
          Weekday closures only. Saturdays and Sundays are already skipped. The 2026 list matches the NSE capital-market circular, including the 15 Jan election holiday. NSE has not published 2027 yet, so those dates stay tentative and a moon-sighting festival can still move by a day.
        </p>
      </div>
      <div className={styles.card}>
        <h2>Data</h2>
        <div className={styles.row}>
          <button type="button" className={cx(styles.btn, styles.ghost)} onClick={exportCsv}>
            Export trades (CSV)
          </button>
          <button type="button" className={cx(styles.btn, styles.danger)} onClick={onReset}>
            Delete all trades
          </button>
        </div>
        <p className={styles.hint}>Trades are saved in this browser only. Export a CSV to keep a backup.</p>
      </div>
    </section>
  );
}
