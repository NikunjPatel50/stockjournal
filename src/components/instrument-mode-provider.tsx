"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useIsAdmin } from "@/components/admin/admin-access-provider";
import {
  detectInstrumentMode,
  instrumentHref,
  switchInstrumentPath,
  tabForPathname,
  type InstrumentMode,
} from "@/lib/instrument-mode";

const STORAGE_KEY = "instrument-mode";

type InstrumentModeContextValue = {
  mode: InstrumentMode;
  hrefFor: (href: string) => string;
  /** The other book's URL for this tab. Stocks and options never share a path. */
  pathFor: (mode: InstrumentMode) => string;
  selectMode: (mode: InstrumentMode) => void;
  /** Warm the page the switch would open, so the swap needs no server wait. */
  prefetchMode: (mode: InstrumentMode) => void;
};

const InstrumentModeContext = createContext<InstrumentModeContextValue | null>(
  null
);

function readStoredMode(): InstrumentMode {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "options" ? "options" : "stocks";
  } catch {
    return "stocks";
  }
}

const subscribeToNothing = () => () => {};

/** Load the client bundle for a trading page before the click, so the swap paints from cache. */
function warmClientPage(href: string) {
  switch (href) {
    case "/dashboard":
      void import("@/app/(app)/dashboard/page");
      return;
    case "/options/dashboard":
      void import("@/components/options/dashboard/options-dashboard-workspace");
      return;
    case "/journal":
      void import("@/app/(app)/journal/page");
      return;
    case "/options/journal":
      void import("@/components/options/journal/options-journal-workspace");
      return;
    case "/options/screener":
      void import("@/components/options/screener/options-screener-page");
      return;
    case "/analytics":
      void import("@/app/(app)/analytics/page");
      return;
    case "/options/analytics":
      void import("@/components/options/analytics/options-analytics-workspace");
      return;
    case "/options/backtesting":
      void import("@/components/options/backtesting/backtesting-workspace");
      return;
    case "/calendar":
      void import("@/app/(app)/calendar/page");
      return;
    case "/options/calendar":
      void import("@/components/calendar/pnl-calendar-view");
      return;
    case "/pnl":
      void import("@/app/(app)/pnl/pnl-tracker-client");
      return;
    case "/options/pnl":
      void import("@/app/(app)/pnl/pnl-tracker-client");
      return;
    default:
      return;
  }
}

export function InstrumentModeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const detected = detectInstrumentMode(pathname);
  const storedMode = useSyncExternalStore<InstrumentMode>(
    subscribeToNothing,
    readStoredMode,
    () => "stocks"
  );
  const [visited, setVisited] = useState<InstrumentMode | null>(null);
  const [lastPath, setLastPath] = useState({
    stocks: "/dashboard",
    options: "/options/dashboard",
  });
  const [seenPath, setSeenPath] = useState<string | null>(null);
  const pendingHref = useRef<string | null>(null);

  if (seenPath !== pathname) {
    pendingHref.current = null;
    setSeenPath(pathname);
    if (detected) {
      setVisited(detected);
      const route = tabForPathname(pathname);
      if (route) {
        const href = detected === "options" ? route.options : route.stocks;
        setLastPath((prev) =>
          prev[detected] === href ? prev : { ...prev, [detected]: href }
        );
      }
    }
  }

  useEffect(() => {
    if (!detected) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, detected);
    } catch {
      // Private browsing can block storage; the URL still carries the mode.
    }
  }, [detected]);

  const isAdmin = useIsAdmin();
  const mode = isAdmin ? (detected ?? visited ?? storedMode) : "stocks";
  const other: InstrumentMode = mode === "options" ? "stocks" : "options";
  const pathFor = useCallback(
    (next: InstrumentMode) =>
      switchInstrumentPath(pathname, next, lastPath[next]),
    [pathname, lastPath]
  );
  const otherHref = pathFor(other);

  useEffect(() => {
    if (!isAdmin) return;
    router.prefetch(otherHref);
    warmClientPage(otherHref);
  }, [isAdmin, otherHref, router]);

  const value = useMemo<InstrumentModeContextValue>(
    () => ({
      mode,
      hrefFor: (href) => instrumentHref(href, mode),
      pathFor,
      selectMode: (next) => {
        if (next === mode) return;
        const href = pathFor(next);
        if (!href || href === pathname || pendingHref.current === href) return;
        pendingHref.current = href;
        warmClientPage(href);
        router.push(href, { scroll: false });
      },
      prefetchMode: (next) => {
        if (next === mode) return;
        const href = pathFor(next);
        if (!href || href === pathname) return;
        router.prefetch(href);
        warmClientPage(href);
      },
    }),
    [mode, pathname, pathFor, router]
  );

  return (
    <InstrumentModeContext.Provider value={value}>
      {children}
    </InstrumentModeContext.Provider>
  );
}

export function useInstrumentMode() {
  const value = useContext(InstrumentModeContext);
  if (!value) {
    throw new Error("useInstrumentMode must be used within InstrumentModeProvider");
  }
  return value;
}
