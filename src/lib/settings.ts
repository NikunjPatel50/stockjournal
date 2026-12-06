import type { ExitPlanSettings } from "@/lib/options-exit-plan";
import {
  defaultOptionsLogStrategies,
  normalizeOptionsLogStrategies,
  type OptionsLogStrategy,
} from "@/lib/options-log-strategies";
import {
  GUEST_SETTINGS_STORAGE_KEY,
  LEGACY_SETTINGS_STORAGE_KEY,
  settingsStorageKey,
} from "@/lib/user-storage";

export type ThemeMode = "dark" | "light" | "system";
export type ColorSemantics = "classic" | "colorblind";
export type TableDensity = "compact" | "normal" | "comfortable";
export type LandingPage =
  | "/dashboard"
  | "/journal"
  | "/goals"
  | "/settings";
export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR" | "CAD";

/** Primary display currency for the product (Indian market). */
export const DEFAULT_CURRENCY: CurrencyCode = "INR";

export interface CustomTag {
  id: string;
  label: string;
  color: string;
}

export type StocksCommissionMode = "per_trade" | "per_share";
export type OptionsCommissionMode = "per_order" | "per_lot";
export type TradeStyle = "intraday" | "swing" | "position";
export type MaxRiskMode = "percent" | "fixed";

export interface DeskRiskGuardrails {
  maxRiskMode: MaxRiskMode;
  maxRiskValue: number;
  defaultRiskReward: string;
  dailyMaxDrawdown: number;
  dailyMaxDrawdownMode: MaxRiskMode;
  maxConsecutiveLosses: number;
}

export interface StocksDeskSettings {
  commission: number;
  commissionMode: StocksCommissionMode;
  risk: DeskRiskGuardrails;
  /** Default stop distance when using the position sizer (% from entry). */
  defaultStopPct: number;
  /** Default target distance (% from entry) when not using R:R math. */
  defaultTargetPct: number;
  includeCommissionInPnl: boolean;
  defaultStyle: TradeStyle;
  showRMultipleInJournal: boolean;
  warnOvernightExposure: boolean;
  warnBeforeMarketCloseMins: number;
  strategies: string[];
  tags: CustomTag[];
}

export interface OptionsDeskSettings {
  commission: number;
  commissionMode: OptionsCommissionMode;
  risk: DeskRiskGuardrails;
  defaultContracts: number;
  maxOpenPositions: number;
  /** Cap premium / margin at risk as % of account baseline per new trade. 0 = off. */
  maxPremiumAtRiskPct: number;
  exitPlan: {
    profitTargetPct: number;
    lossMultiple: number;
    debitStopPct: number;
  };
  /** Verdict column: Exit when profit reaches this % of max profit. */
  verdictProfitPct: number;
  showPopInDetail: boolean;
  showPayoffOnLog: boolean;
  /** Highlight open rows when DTE is at or below this value. 0 = off. */
  highlightDteDays: number;
  chainRefreshSec: number;
  strategies: string[];
  /** Structures shown on the options log form. */
  logStrategies: OptionsLogStrategy[];
  tags: CustomTag[];
}

/** @deprecated Legacy shape — migrated into `stocks` / `options` on load. */
export interface LegacyRiskBlock {
  defaultCommission: number;
  commissionMode: "per_trade" | "per_contract";
  maxRiskMode: MaxRiskMode;
  maxRiskValue: number;
  defaultRiskReward: string;
  dailyMaxDrawdown: number;
  dailyMaxDrawdownMode: MaxRiskMode;
  maxConsecutiveLosses: number;
}

export interface AppSettings {
  profile: {
    fullName: string;
    handle: string;
    initials: string;
    currency: CurrencyCode;
    startingBalance: number;
  };
  stocks: StocksDeskSettings;
  options: OptionsDeskSettings;
  display: {
    theme: ThemeMode;
    colorSemantics: ColorSemantics;
    density: TableDensity;
    landingPage: LandingPage;
    /** Allow generating public share links for closed trades (default on for growth). */
    allowTradeSharing: boolean;
  };
}

export const CURRENCY_OPTIONS: {
  code: CurrencyCode;
  label: string;
  symbol: string;
}[] = [
  { code: "USD", label: "USD $", symbol: "$" },
  { code: "EUR", label: "EUR €", symbol: "€" },
  { code: "GBP", label: "GBP £", symbol: "£" },
  { code: "INR", label: "INR ₹", symbol: "₹" },
  { code: "CAD", label: "CAD $", symbol: "C$" },
];

export const TAG_COLORS = [
  "#10b981",
  "#f43f5e",
  "#f59e0b",
  "#6366f1",
  "#06b6d4",
  "#a855f7",
  "#84cc16",
  "#64748b",
];

/** @deprecated Use per-user keys via user-storage.ts */
export const SETTINGS_STORAGE_KEY = "tradetracker_settings_v1";
/** @deprecated Use per-user keys via user-storage.ts */
export const TRADES_BACKUP_KEY = "tradelog_trades";

/** Old app default — migrated to 0 so equity is not inflated until the user sets a baseline. */
export const LEGACY_DEFAULT_STARTING_BALANCE = 100_000;

const defaultDeskRisk = (): DeskRiskGuardrails => ({
  maxRiskMode: "percent",
  maxRiskValue: 1,
  defaultRiskReward: "1:2",
  dailyMaxDrawdown: 3,
  dailyMaxDrawdownMode: "percent",
  maxConsecutiveLosses: 3,
});

export const DEFAULT_OPTIONS_STRATEGIES = [
  "Bull Put Spread",
  "Bear Call Spread",
  "Bull Call Spread",
  "Iron Condor",
  "Short Straddle",
  "Covered Call",
];

export const defaultSettings: AppSettings = {
  profile: {
    fullName: "",
    handle: "",
    initials: "—",
    currency: DEFAULT_CURRENCY,
    startingBalance: 0,
  },
  stocks: {
    commission: 0,
    commissionMode: "per_trade",
    risk: defaultDeskRisk(),
    defaultStopPct: 2,
    defaultTargetPct: 4,
    includeCommissionInPnl: true,
    defaultStyle: "swing",
    showRMultipleInJournal: true,
    warnOvernightExposure: true,
    warnBeforeMarketCloseMins: 15,
    strategies: [],
    tags: [],
  },
  options: {
    commission: 0,
    commissionMode: "per_lot",
    risk: defaultDeskRisk(),
    defaultContracts: 1,
    maxOpenPositions: 0,
    maxPremiumAtRiskPct: 0,
    exitPlan: {
      profitTargetPct: 70,
      lossMultiple: 3,
      debitStopPct: 50,
    },
    verdictProfitPct: 70,
    showPopInDetail: true,
    showPayoffOnLog: true,
    highlightDteDays: 3,
    chainRefreshSec: 15,
    strategies: [...DEFAULT_OPTIONS_STRATEGIES],
    logStrategies: defaultOptionsLogStrategies(),
    tags: [],
  },
  display: {
    theme: "dark",
    colorSemantics: "classic",
    density: "normal",
    landingPage: "/dashboard",
    allowTradeSharing: true,
  },
};

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function currencySymbol(code: CurrencyCode): string {
  return CURRENCY_OPTIONS.find((c) => c.code === code)?.symbol ?? "₹";
}

function normalizeLandingPage(value: unknown): LandingPage {
  if (value === "/journal" || value === "/goals" || value === "/settings") {
    return value;
  }
  return "/dashboard";
}

function legacyRiskBlock(parsed: Partial<AppSettings>): LegacyRiskBlock | null {
  const raw = parsed as Partial<AppSettings & { risk?: LegacyRiskBlock }>;
  return raw.risk ?? null;
}

function legacyCustomization(parsed: Partial<AppSettings>) {
  const raw = parsed as Partial<
    AppSettings & { customization?: { strategies?: string[]; tags?: CustomTag[] } }
  >;
  return raw.customization;
}

function mergeDeskRisk(
  base: DeskRiskGuardrails,
  next?: Partial<DeskRiskGuardrails>,
  legacy?: LegacyRiskBlock | null
): DeskRiskGuardrails {
  return {
    maxRiskMode:
      next?.maxRiskMode ?? legacy?.maxRiskMode ?? base.maxRiskMode,
    maxRiskValue:
      next?.maxRiskValue ?? legacy?.maxRiskValue ?? base.maxRiskValue,
    defaultRiskReward:
      next?.defaultRiskReward ??
      legacy?.defaultRiskReward ??
      base.defaultRiskReward,
    dailyMaxDrawdown:
      next?.dailyMaxDrawdown ??
      legacy?.dailyMaxDrawdown ??
      base.dailyMaxDrawdown,
    dailyMaxDrawdownMode:
      next?.dailyMaxDrawdownMode ??
      legacy?.dailyMaxDrawdownMode ??
      base.dailyMaxDrawdownMode,
    maxConsecutiveLosses:
      next?.maxConsecutiveLosses ??
      legacy?.maxConsecutiveLosses ??
      base.maxConsecutiveLosses,
  };
}

function mergeStocksDesk(parsed: Partial<AppSettings>): StocksDeskSettings {
  const legacy = legacyRiskBlock(parsed);
  const legacyCustom = legacyCustomization(parsed);
  const base = defaultSettings.stocks;
  const next = parsed.stocks;

  return {
    ...base,
    ...next,
    commission: next?.commission ?? legacy?.defaultCommission ?? base.commission,
    commissionMode:
      next?.commissionMode ??
      (legacy?.commissionMode === "per_contract"
        ? "per_share"
        : legacy?.commissionMode === "per_trade"
          ? "per_trade"
          : base.commissionMode),
    risk: mergeDeskRisk(base.risk, next?.risk, legacy),
    defaultStopPct: next?.defaultStopPct ?? base.defaultStopPct,
    defaultTargetPct: next?.defaultTargetPct ?? base.defaultTargetPct,
    includeCommissionInPnl:
      next?.includeCommissionInPnl ?? base.includeCommissionInPnl,
    defaultStyle: next?.defaultStyle ?? base.defaultStyle,
    showRMultipleInJournal:
      next?.showRMultipleInJournal ?? base.showRMultipleInJournal,
    warnOvernightExposure:
      next?.warnOvernightExposure ?? base.warnOvernightExposure,
    warnBeforeMarketCloseMins:
      next?.warnBeforeMarketCloseMins ?? base.warnBeforeMarketCloseMins,
    strategies:
      next?.strategies ??
      legacyCustom?.strategies ??
      base.strategies,
    tags: next?.tags ?? legacyCustom?.tags ?? base.tags,
  };
}

function mergeOptionsDesk(parsed: Partial<AppSettings>): OptionsDeskSettings {
  const legacy = legacyRiskBlock(parsed);
  const legacyCustom = legacyCustomization(parsed);
  const base = defaultSettings.options;
  const next = parsed.options;

  return {
    ...base,
    ...next,
    commission: next?.commission ?? legacy?.defaultCommission ?? base.commission,
    commissionMode:
      next?.commissionMode ??
      (legacy?.commissionMode === "per_trade"
        ? "per_order"
        : legacy?.commissionMode === "per_contract"
          ? "per_lot"
          : base.commissionMode),
    risk: mergeDeskRisk(base.risk, next?.risk, legacy),
    defaultContracts: next?.defaultContracts ?? base.defaultContracts,
    maxOpenPositions: next?.maxOpenPositions ?? base.maxOpenPositions,
    maxPremiumAtRiskPct:
      next?.maxPremiumAtRiskPct ?? base.maxPremiumAtRiskPct,
    exitPlan: {
      ...base.exitPlan,
      ...next?.exitPlan,
    },
    verdictProfitPct: next?.verdictProfitPct ?? base.verdictProfitPct,
    showPopInDetail: next?.showPopInDetail ?? base.showPopInDetail,
    showPayoffOnLog: next?.showPayoffOnLog ?? base.showPayoffOnLog,
    highlightDteDays: next?.highlightDteDays ?? base.highlightDteDays,
    chainRefreshSec: next?.chainRefreshSec ?? base.chainRefreshSec,
    strategies:
      next?.strategies?.length
        ? next.strategies
        : legacyCustom?.strategies?.length
          ? legacyCustom.strategies
          : base.strategies,
    logStrategies: normalizeOptionsLogStrategies(next?.logStrategies),
    tags: next?.tags ?? legacyCustom?.tags ?? base.tags,
  };
}

export function mergeSettings(parsed: Partial<AppSettings>): AppSettings {
  const merged: AppSettings = {
    profile: {
      ...defaultSettings.profile,
      ...parsed.profile,
      currency: DEFAULT_CURRENCY,
    },
    stocks: mergeStocksDesk(parsed),
    options: mergeOptionsDesk(parsed),
    display: {
      ...defaultSettings.display,
      ...parsed.display,
      landingPage: normalizeLandingPage(parsed.display?.landingPage),
      allowTradeSharing:
        parsed.display?.allowTradeSharing ??
        defaultSettings.display.allowTradeSharing,
    },
  };

  if (merged.profile.startingBalance === LEGACY_DEFAULT_STARTING_BALANCE) {
    merged.profile.startingBalance = 0;
  }

  return merged;
}

export function deskSettingsForMode(
  settings: AppSettings,
  mode: "stocks" | "options"
): StocksDeskSettings | OptionsDeskSettings {
  return mode === "options" ? settings.options : settings.stocks;
}

export function optionsExitPlanFromDesk(
  desk: OptionsDeskSettings
): ExitPlanSettings {
  return {
    profitTargetPct: desk.exitPlan.profitTargetPct,
    lossMultiple: desk.exitPlan.lossMultiple,
    debitStopPct: desk.exitPlan.debitStopPct,
  };
}

export function loadSettings(userId?: string | null): AppSettings {
  if (typeof window === "undefined") return defaultSettings;

  const storageKey = userId
    ? settingsStorageKey(userId)
    : GUEST_SETTINGS_STORAGE_KEY;

  try {
    let raw = localStorage.getItem(storageKey);

    if (userId && !raw) {
      const legacy = localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
      if (legacy) {
        raw = legacy;
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem(LEGACY_SETTINGS_STORAGE_KEY);
      }
    }

    if (!raw) return { ...defaultSettings };
    return mergeSettings(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(settings: AppSettings, userId?: string | null) {
  if (typeof window === "undefined") return;

  const storageKey = userId
    ? settingsStorageKey(userId)
    : GUEST_SETTINGS_STORAGE_KEY;

  localStorage.setItem(storageKey, JSON.stringify(settings));
  window.dispatchEvent(new Event("tradetracker-settings-updated"));
}

/** Apply non-theme display prefs. Theme class is owned by `next-themes`. */
export function applyDisplaySettings(display: AppSettings["display"]) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.colorSemantics = display.colorSemantics;
  root.dataset.density = display.density;
}
