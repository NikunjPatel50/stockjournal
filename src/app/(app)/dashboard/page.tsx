"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnalyticsHeader } from "@/components/analytics/analytics-header";
import { PnlBreakdownCard } from "@/components/analytics/pnl-breakdown-card";
import { RecentTradesCard } from "@/components/analytics/recent-trades-card";
import { KpiRibbon } from "@/components/analytics/kpi-ribbon";
import { PortfolioSummaryStrip } from "@/components/analytics/portfolio-summary-strip";
import { useJournalTrades } from "@/components/journal-trades-provider";
import {
  useJournalMarket,
  useRegionTrades,
} from "@/components/journal/journal-market-provider";
import { useSettings } from "@/components/settings/settings-provider";
import {
  computeWeeklyPnl,
  computeEquitySeries,
  computeKpisFromEquity,
  emptyAnalyticsFilters,
  filterAnalyticsTrades,
  type AnalyticsFilters,
} from "@/lib/analytics";
import { computeCapitalBase, computeOvernightRisk } from "@/lib/overnight-risk";
import {
  isFirstTradeInMarketRegion,
  resolveTradeRegionId,
} from "@/lib/journal-market-regions";
import type { JournalTrade } from "@/lib/journal-types";
import { enrichSavedTradeFundamentals } from "@/lib/trade-fundamentals";
import { APP_PAGE_SHELL_CLASS } from "@/lib/app-shell";
import { LazySection } from "@/components/lazy-section";

const AddTradeModal = dynamic(
  () =>
    import("@/components/journal/add-trade-modal").then((mod) => ({
      default: mod.AddTradeModal,
    })),
  { ssr: false }
);

const TradePulseSection = dynamic(
  () =>
    import("@/components/trade-pulse/trade-pulse-section").then((mod) => ({
      default: mod.TradePulseSection,
    })),
  { loading: () => <div className="min-h-[8rem] animate-pulse rounded-xl bg-muted/40" /> }
);

const MainCharts = dynamic(
  () =>
    import("@/components/analytics/main-charts").then((mod) => ({
      default: mod.MainCharts,
    })),
  { loading: () => <div className="min-h-[16rem] animate-pulse rounded-xl bg-muted/40" /> }
);

const OvernightRiskCard = dynamic(
  () =>
    import("@/components/analytics/overnight-risk-card").then((mod) => ({
      default: mod.OvernightRiskCard,
    })),
  { loading: () => <div className="min-h-[12rem] animate-pulse rounded-xl bg-muted/40" /> }
);

const MonthlyPerformanceCard = dynamic(
  () =>
    import("@/components/analytics/monthly-performance-card").then((mod) => ({
      default: mod.MonthlyPerformanceCard,
    })),
  { loading: () => <div className="min-h-[12rem] animate-pulse rounded-xl bg-muted/40" /> }
);

const PortfolioOverviewCard = dynamic(
  () =>
    import("@/components/analytics/portfolio-overview-card").then((mod) => ({
      default: mod.PortfolioOverviewCard,
    })),
  { loading: () => <div className="min-h-[18rem] animate-pulse rounded-2xl bg-muted/40" /> }
);

const BenchmarkComparisonCard = dynamic(
  () =>
    import("@/components/analytics/benchmark-comparison-card").then((mod) => ({
      default: mod.BenchmarkComparisonCard,
    })),
  { loading: () => <div className="min-h-[18rem] animate-pulse rounded-2xl bg-muted/40" /> }
);

export default function DashboardPage() {
  const router = useRouter();
  const { trades: allTrades, setTrades } = useJournalTrades();
  const { setActiveRegionId } = useJournalMarket();
  const { settings } = useSettings();
  const defaultCurrency = settings.profile.currency;
  const { trades, currency } = useRegionTrades();
  const capitalBase = useMemo(() => computeCapitalBase(trades), [trades]);
  const [filters, setFilters] = useState<AnalyticsFilters>(
    emptyAnalyticsFilters()
  );
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(
    () => filterAnalyticsTrades(trades, filters),
    [trades, filters]
  );

  const equity = useMemo(
    () => computeEquitySeries(filtered, capitalBase),
    [filtered, capitalBase]
  );
  const kpis = useMemo(
    () => computeKpisFromEquity(filtered, capitalBase, equity),
    [filtered, capitalBase, equity]
  );
  const weeklyPnl = useMemo(() => computeWeeklyPnl(filtered), [filtered]);
  const overnightRisk = useMemo(
    () => computeOvernightRisk(trades),
    [trades]
  );

  function handleSave(trade: JournalTrade) {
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
      setActiveRegionId(resolveTradeRegionId(trade, defaultCurrency));
    }

    void enrichSavedTradeFundamentals(trade, currency, setTrades);
    router.push("/journal");
  }

  return (
    <div className={APP_PAGE_SHELL_CLASS}>
      <AnalyticsHeader
        filters={filters}
        onFiltersChange={setFilters}
        title="Dashboard"
        onLogTrade={() => setModalOpen(true)}
      />
      <div className="grid min-w-0 items-stretch gap-4 xl:grid-cols-[minmax(0,2.2fr)_minmax(17rem,1fr)]">
        <PortfolioOverviewCard trades={trades} currency={currency} />
        <aside className="flex min-w-0 flex-col rounded-2xl bg-[#27594e] px-5 py-6 text-white sm:px-6 dark:bg-[#193f36]" aria-labelledby="balances-title">
          <h2 id="balances-title" className="mb-5 text-xl font-medium tracking-tight">Account snapshot</h2>
          <PortfolioSummaryStrip trades={trades} currency={currency} filters={filters} />
        </aside>
      </div>

      <section aria-labelledby="trade-results" className="min-w-0 space-y-3">
        <h2 id="trade-results" className="text-xl font-semibold tracking-tight">Trading results</h2>
        <KpiRibbon kpis={kpis} capitalBase={capitalBase} />
      </section>

      <section aria-labelledby="benchmark" className="min-w-0 space-y-3">
        <h2 id="benchmark" className="text-xl font-semibold tracking-tight">Benchmark comparison</h2>
        <BenchmarkComparisonCard trades={trades} currency={currency} />
      </section>

      <LazySection minHeight="8rem">
        <TradePulseSection />
      </LazySection>

      <LazySection minHeight="12rem">
        <section className="space-y-3" aria-labelledby="risk-review">
          <h2 id="risk-review" className="text-xl font-semibold tracking-tight">Exposure and trade outcomes</h2>
          <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <OvernightRiskCard summary={overnightRisk} currency={currency} className="rounded-2xl shadow-none ring-0" />
            <PnlBreakdownCard trades={filtered} />
          </div>
        </section>
      </LazySection>

      <LazySection minHeight="16rem">
        <section className="space-y-3" aria-labelledby="performance-history">
          <h2 id="performance-history" className="text-xl font-semibold tracking-tight">Performance history</h2>
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <MainCharts equity={equity} weeklyPnl={weeklyPnl} />
            <MonthlyPerformanceCard trades={filtered} startingEquity={capitalBase} />
          </div>
        </section>
      </LazySection>

      <LazySection minHeight="12rem">
        <RecentTradesCard trades={filtered} currency={currency} />
      </LazySection>

      <AddTradeModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        trades={trades}
        onSave={handleSave}
      />
    </div>
  );
}
