/** Preview ("Analytics") page copy — large screenshots with numbered callouts. */

export const PREVIEW_HERO = {
  eyebrow: "App preview",
  title: "See the same screens you get after sign-up",
  subhead:
    "A walkthrough of the dashboard, journal, analytics, and calendar. The real layout, with sample stock and options trades.",
  primaryCta: { label: "Start free", href: "/login" },
  secondaryCta: { label: "See features", href: "/features" },
} as const;

export type PreviewCallout = { n: number; title: string; body: string };

export type PreviewView = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  screenshot: { src: string; alt: string; width: number; height: number };
  callouts: PreviewCallout[];
};

export const PREVIEW_VIEWS: PreviewView[] = [
  {
    id: "dashboard",
    eyebrow: "Dashboard",
    title: "Performance and open risk in one view",
    body: "Your KPIs, equity curve, and overnight exposure update as you log trades, with period filters across the top.",
    screenshot: {
      src: "/screenshots/dashboard.png",
      alt: "Dashboard with KPI ribbon, investment summary, and an equity curve chart",
      width: 2880,
      height: 1800,
    },
    callouts: [
      { n: 1, title: "KPI ribbon", body: "Net realized P&L, profit factor, win rate, average R:R, and max drawdown." },
      { n: 2, title: "Period filters", body: "Switch between today, 7D, 30D, 3M, YTD, or a custom range." },
      { n: 3, title: "Investment summary", body: "Invested, current value, overall P&L, and total active trades." },
      { n: 4, title: "Equity curve", body: "Portfolio value and total P&L plotted over your selected period." },
    ],
  },
  {
    id: "journal",
    eyebrow: "Journal",
    title: "A trade log built for review",
    body: "Filter by period, search by ticker or tag, and manage active and closed positions with a performance ribbon on top.",
    screenshot: {
      src: "/screenshots/journal.png",
      alt: "Trade journal with a performance ribbon and an active trade log table",
      width: 2880,
      height: 1800,
    },
    callouts: [
      { n: 1, title: "Search and filters", body: "Find trades by ticker, note, tag, or time period." },
      { n: 2, title: "Performance ribbon", body: "Total P&L, win rate, accuracy, invested, and reward-to-risk." },
      { n: 3, title: "Active trade log", body: "Open positions with entry, invested, net P&L, R:R, and hold time." },
    ],
  },
  {
    id: "analytics",
    eyebrow: "Analytics",
    title: "Attribution that shows what is working",
    body: "Break realized P&L down by sector and market cap, read a P&L calendar, and track open-position risk without a spreadsheet.",
    screenshot: {
      src: "/screenshots/analytics.png",
      alt: "Analytics page with sector and market-cap attribution and risk metrics",
      width: 2880,
      height: 1800,
    },
    callouts: [
      { n: 1, title: "Risk ribbon", body: "Return on capital, win rate, profit factor, expectancy, and drawdown." },
      { n: 2, title: "Sector attribution", body: "Realized P&L grouped by company sector." },
      { n: 3, title: "Market-cap attribution", body: "Results grouped by large, mid, small, and micro cap." },
    ],
  },
  {
    id: "calendar",
    eyebrow: "Calendar",
    title: "Daily and monthly P&L at a glance",
    body: "Spot green and red streaks across the month and drill into individual sessions.",
    screenshot: {
      src: "/screenshots/calendar.png",
      alt: "P&L calendar with daily results and monthly summaries",
      width: 2880,
      height: 1800,
    },
    callouts: [
      { n: 1, title: "Daily cells", body: "Each day shows realized P&L for closed trades." },
      { n: 2, title: "Monthly summary", body: "Totals and streaks roll up per month." },
    ],
  },
];
