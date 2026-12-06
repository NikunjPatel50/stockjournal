/** Homepage copy — one place to edit marketing text. Facts only; no invented claims. */

export const HOME_HERO = {
  eyebrow: "Swing trading journal",
  title: "Know exactly how your swing trades are performing.",
  subhead:
    "Log your stock and options trades, then review dashboard P&L, overnight gap risk, and closed-trade results in one place. Free core features, no credit card.",
  primaryCta: { label: "Start free", href: "/login" },
  secondaryCta: { label: "Preview the app", href: "/preview" },
  screenshot: {
    src: "/screenshots/dashboard.png",
    alt: "SwingTradingLog dashboard showing portfolio KPIs, overnight exposure, and an equity curve",
    width: 2880,
    height: 1800,
  },
} as const;

export const HOME_TRUST = [
  "Free core features",
  "No credit card",
  "CSV export and JSON backup",
] as const;

export const HOME_FEATURES = [
  {
    id: "journal",
    eyebrow: "Trade journal",
    title: "A fast log for every position",
    body: "Record entry and exit, stops, targets, strategy tags, and notes in under two minutes. Active positions stay separate from closed trades, so you always see open risk, not just history.",
    bullets: [
      "Stocks and options",
      "Attach chart screenshots per trade",
      "Filter by strategy, tag, or outcome",
    ],
    screenshot: {
      src: "/screenshots/journal.png",
      alt: "Trade journal with an active trade log, filters, and a performance summary ribbon",
      width: 2880,
      height: 1800,
    },
  },
  {
    id: "dashboard",
    eyebrow: "Dashboard analytics",
    title: "Performance at a glance",
    body: "Net P&L, profit factor, win rate, average R:R, and drawdown update as you log trades. Period filters and an equity curve let you review a week without exporting to a spreadsheet.",
    bullets: [
      "KPI ribbon with period filters",
      "Equity curve and weekly P&L",
      "Display currency in INR",
    ],
    screenshot: {
      src: "/screenshots/dashboard.png",
      alt: "Dashboard with net P&L, win rate, profit factor, and an equity curve chart",
      width: 2880,
      height: 1800,
    },
  },
  {
    id: "gap-risk",
    eyebrow: "Overnight & weekend gap risk",
    title: "See exposure before you hold",
    body: "Multi-day holds carry gap risk while the market is closed. The dashboard totals notional on open positions and flags overnight, weekend, and holiday exposure so you can size with it in view.",
    bullets: [
      "Notional on open positions",
      "Overnight, weekend, and holiday flags",
      "Exposure shown next to P&L",
    ],
    screenshot: {
      src: "/screenshots/dashboard.png",
      alt: "Dashboard panel highlighting overnight and weekend exposure on open positions",
      width: 2880,
      height: 1800,
    },
  },
] as const;

export const HOME_ANALYTICS = {
  eyebrow: "Analytics",
  title: "The numbers that tell you what to change",
  body: "Every metric is computed from your logged trades. No manual formulas, no stale spreadsheet.",
  stats: [
    { label: "Win rate", value: "47.1%", tone: "neutral" as const },
    { label: "Profit factor", value: "0.56", tone: "neutral" as const },
    { label: "Average R:R", value: "1 : 2", tone: "positive" as const },
  ],
} as const;

export const HOME_WORKFLOW = {
  eyebrow: "Workflow",
  title: "Log, track, review",
  steps: [
    {
      step: "01",
      title: "Log",
      body: "Add a trade with entry, stop, target, and tags in a couple of minutes.",
    },
    {
      step: "02",
      title: "Track",
      body: "Watch open positions and overnight exposure update on the dashboard.",
    },
    {
      step: "03",
      title: "Review",
      body: "Close trades and read win rate, R:R, and drawdown to adjust your plan.",
    },
  ],
} as const;

export const HOME_SHARE = {
  eyebrow: "Shareable trade cards",
  title: "Turn a closed trade into a clean card",
  body: "Generate a branded image or a public link for any closed trade. Sharing is optional and can be turned off in Settings; your journal stays private.",
  screenshot: {
    src: "/screenshots/share-card.png",
    alt: "Closed-trade share card for TATAMOTORS showing R-multiple, P&L, and hold duration",
    width: 1200,
    height: 630,
  },
} as const;

export const HOME_FAQ = [
  {
    question: "Is SwingTradingLog free?",
    answer:
      "Yes. The core journal, dashboard analytics, overnight gap risk, CSV export, and JSON backup are free, with no credit card required.",
  },
  {
    question: "Which assets can I journal?",
    answer:
      "Stocks and options. Each trade supports direction, stops, targets, fees, tags, notes, and an optional chart screenshot.",
  },
  {
    question: "Can I export my trades?",
    answer:
      "Yes. Export to CSV and download or restore a JSON workspace backup from Settings → Data.",
  },
  {
    question: "Does it work on mobile?",
    answer:
      "SwingTradingLog runs in a mobile browser today. Native apps are on the roadmap.",
  },
] as const;

export const HOME_CTA = {
  title: "Start your swing trading journal",
  body: "Create a free account and log your next trade in minutes.",
  primaryCta: { label: "Start free", href: "/login" },
  secondaryCta: { label: "Preview the app", href: "/preview" },
} as const;
