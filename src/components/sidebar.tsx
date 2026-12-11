"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LineChart,
  MessageSquare,
  ScanSearch,
  Settings,
} from "lucide-react";
import { useIsAdmin } from "@/components/admin/admin-access-provider";
import { BrandLogo } from "@/components/brand-logo";
import { useInstrumentMode } from "@/components/instrument-mode-provider";
import { MarketIndicesPanel } from "@/components/sidebar/market-indices-panel";
import { useOptimisticPathname } from "@/hooks/use-optimistic-pathname";
import { cn } from "@/lib/utils";

const tradingNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/screener", label: "Screener", icon: ScanSearch, adminOnly: true },
  { href: "/journal", label: "Journal", icon: BookOpen },
] as const;

const accountNav = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/feedback", label: "Feedback", icon: MessageSquare },
] as const;

const SIDEBAR_INSET_SHELL =
  "rounded-xl border border-border bg-card text-foreground";

function isActiveRoute(pathname: string, href: string) {
  if (pathname === href) return true;
  const dashboardRoot = href === "/dashboard" || href === "/options/dashboard";
  if (dashboardRoot) return false;
  return pathname.startsWith(`${href}/`);
}

function SidebarSectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 pb-2 text-xs font-medium text-slate-600 dark:text-slate-400">
      {children}
    </p>
  );
}

function NavContent({ pathnameOverride }: { pathnameOverride?: string }) {
  const { activePathname: pathname, onNavigate } =
    useOptimisticPathname(pathnameOverride);
  const { hrefFor, mode } = useInstrumentMode();
  const isAdmin = useIsAdmin();
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const [animateIndicator, setAnimateIndicator] = useState(false);

  const placeIndicator = useCallback((target: HTMLElement) => {
    const list = listRef.current;
    if (!list) return;
    setIndicator({
      top: target.offsetTop,
      height: target.offsetHeight,
    });
  }, []);

  useLayoutEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>(
      '[aria-current="page"]'
    );
    if (!active) {
      setIndicator(null);
      return;
    }
    placeIndicator(active);
    const frame = requestAnimationFrame(() => setAnimateIndicator(true));
    return () => cancelAnimationFrame(frame);
  }, [pathname, placeIndicator, isAdmin, mode]);

  const navGroups = [
    {
      label: "Trading",
      items: [
        ...tradingNav.filter(
          (item) => !("adminOnly" in item && item.adminOnly) || isAdmin
        ),
        { href: "/pnl", label: "P/L Tracker", icon: LineChart },
      ],
    },
    { label: "Account", items: accountNav },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50 text-slate-900 dark:bg-[#192126] dark:text-slate-100">
      <div className="shrink-0 px-5 py-5">
        <Link
          href={hrefFor("/dashboard")}
          className="flex items-center gap-3 rounded-xl outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <BrandLogo
            size="md"
            framedMark={false}
            showWordmark={false}
            logoTheme="auto"
            priority
          />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white">
              SwingTradingLog
            </p>
            <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">
              Trading journal
            </p>
          </div>
        </Link>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3">
        <div className="shrink-0 border-t border-slate-200 dark:border-white/10 py-4">
          <div ref={listRef} className="relative isolate flex flex-col gap-5">
            {indicator ? (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-[#27594e] dark:bg-[#193f36]",
                  animateIndicator &&
                    "transition-transform duration-[180ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
                )}
                style={{
                  height: indicator.height,
                  transform: `translate3d(0, ${indicator.top}px, 0)`,
                }}
              />
            ) : null}
            {navGroups.map((group) => (
              <section key={group.label} className="border-slate-200 dark:border-white/10 [&+section]:border-t [&+section]:pt-4">
                <SidebarSectionLabel>{group.label}</SidebarSectionLabel>
                <nav aria-label={group.label} className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const href = hrefFor(item.href);
                    const active = isActiveRoute(pathname, href);
                    return (
                      <Link
                        key={item.href}
                        href={href}
                        onClick={onNavigate(href)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 dark:focus-visible:ring-emerald-300 motion-reduce:transition-none",
                          active
                            ? "text-white focus-visible:ring-emerald-200"
                            : "text-slate-700 hover:bg-slate-200/60 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center transition-colors duration-150 motion-reduce:transition-none",
                            active
                              ? "text-emerald-200"
                              : "text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-slate-100"
                          )}
                        >
                          <Icon
                            className="size-[18px]"
                            strokeWidth={1.75}
                          />
                        </span>
                        <span className="relative z-10 min-w-0 truncate">
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </nav>
              </section>
            ))}
          </div>
        </div>

        <MarketIndicesPanel
          className={cn(SIDEBAR_INSET_SHELL, "shrink-0")}
          scrollable
        />
      </div>
    </div>
  );
}

export function Sidebar({ pathnameOverride }: { pathnameOverride?: string }) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-full w-72 min-w-72 shrink-0 lg:flex lg:flex-col",
        "border-r border-border bg-sidebar"
      )}
    >
      <NavContent pathnameOverride={pathnameOverride} />
    </aside>
  );
}
