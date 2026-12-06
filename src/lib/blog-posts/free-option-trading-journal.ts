import type { BlogFaqItem, BlogPost } from "@/lib/blog-posts";

const OPTIONS_JOURNAL_FAQS: BlogFaqItem[] = [
  {
    question: "Is there a free option trading journal?",
    answer:
      "Yes. SwingTradingLog is a free option trading journal for stocks and options. You can log calls, puts, and multi-leg strategies, review P&L on a dashboard, and export CSV without a credit card.",
  },
  {
    question: "What should I log in an options trading journal?",
    answer:
      "Log the underlying, strategy, each leg (call or put, long or short, strike, expiry, premium, quantity), fees, stop and target if you use them, and a one-line reason for the trade. Close the position when you exit so realized P&L and win rate stay accurate.",
  },
  {
    question: "Can I journal option spreads, not only single legs?",
    answer:
      "Yes. SwingTradingLog includes templates for long and short calls and puts, credit and debit spreads, straddles, and related structures. Each position keeps its legs together so you review the strategy, not a pile of unlinked tickets.",
  },
  {
    question: "Does a free options journal replace my broker?",
    answer:
      "No. The journal is for logging and review. You still place orders with your broker. Use the journal to see which strategies, expiries, and underlyings actually pay you after fees.",
  },
];

export const FREE_OPTION_TRADING_JOURNAL_POST: BlogPost = {
  slug: "free-option-trading-journal",
  title: "Free Option Trading Journal: Log Calls, Puts, and Spreads",
  description:
    "A free option trading journal for stocks and options. Log legs, expiries, and premiums, then review P&L, win rate, and strategy results without a credit card.",
  publishedAt: "2026-11-05",
  readMinutes: 9,
  tags: ["Journal", "Options", "Free"],
  coverImage: {
    src: "/blog/free-option-trading-journal.png",
    alt: "SwingTradingLog options journal with an open TITAN bull call spread, P&L columns, and payoff chart",
  },
  faqs: OPTIONS_JOURNAL_FAQS,
  seo: {
    metaTitle: "Free Option Trading Journal",
    metaDescription:
      "Use a free option trading journal to log calls, puts, and spreads. Track premiums, expiries, and P&L, then export CSV. No credit card on SwingTradingLog.",
    keywords: [
      "free option trading journal",
      "options trading journal",
      "option trading journal",
      "free options journal",
      "options trade log",
      "options journal app",
      "log options trades",
      "options P&L tracker",
      "credit spread journal",
      "SwingTradingLog options",
    ],
    featuredImagePrompt:
      "Dark fintech desk with a laptop showing an options trading journal, trade log, and P&L, 16:9, no logos.",
    internalLinks: [
      {
        label: "How to Start a Swing Trading Journal",
        path: "/blog/how-to-start-a-swing-trading-journal",
      },
      {
        label: "Trading Journal PDF vs Free Online Journal",
        path: "/blog/trading-journal-pdf-vs-free-online-journal",
      },
      { label: "App preview", path: "/preview" },
      { label: "Sign up free", path: "/login" },
    ],
  },
  blocks: [
    {
      type: "p",
      text: "An options book is harder to review than a stock book. Each trade has an expiry, a strike, a premium, and often more than one leg. A spreadsheet cell labelled P&L does not tell you whether the credit spread, the long call, or the weekly expiry is carrying the account. A free option trading journal is a structured log of those fields plus a review loop you will actually open after a losing week.",
    },
    {
      type: "h2",
      text: "What a free option trading journal is for",
    },
    {
      type: "p",
      text: "The job of the journal is not to place orders. It is to answer four questions on Sunday: Which strategies paid after fees? Which underlyings keep stopping you out? How much theta and expiry risk are you holding overnight? Did you size the trade before you clicked buy?",
    },
    {
      type: "ul",
      items: [
        "Keep each strategy as one position (a spread is one trade, not two unlinked tickets)",
        "Record strike, expiry, premium, quantity, and fees at entry",
        "Mark the position Active while you hold, Closed when you exit",
        "Review win rate, net P&L, and average result by strategy tag",
      ],
    },
    {
      type: "h2",
      text: "Fields that stock journals skip",
    },
    {
      type: "p",
      text: "A stock journal can survive on ticker, shares, entry, and exit. Options need more, or your review will mix a 3-lot weekly put with a 1-lot monthly call and call it the same setup.",
    },
    {
      type: "table",
      caption: "Minimum fields for an options trade log",
      headers: ["Field", "Why it matters"],
      rows: [
        ["Underlying", "Results cluster by name, not by option symbol soup"],
        ["Strategy", "Long call, cash-secured put, bull put spread, and so on"],
        ["Legs", "Side, call or put, strike, expiry, premium, quantity"],
        ["Fees", "Premia look fine until brokerage and STT show up"],
        ["Status", "Open risk versus realized P&L must stay separate"],
        ["Note", "One sentence on the thesis so you can audit it later"],
      ],
    },
    {
      type: "h2",
      text: "Paper, PDF, spreadsheet, or a free journal app",
    },
    {
      type: "p",
      text: "A printed options log works for the first dozen trades. After that you cannot filter last month's credit spreads or sort by days to expiry. Spreadsheets can do it if you maintain every formula. A free online journal stores the same data and computes the review for you.",
    },
    {
      type: "ul",
      items: [
        "Paper or PDF: low friction on day one, no filters or totals",
        "Spreadsheet: full control, easy to break when you add a new strategy",
        "Free option trading journal app: structured legs, dashboard P&L, CSV backup",
      ],
    },
    {
      type: "h2",
      text: "How to review an options week",
    },
    {
      type: "p",
      text: "Do not reread every fill. Filter closed trades for the week, then look at three numbers: net P&L after fees, win rate, and the largest loser. Split the same list by strategy. If long calls are noisy and defined-risk spreads are quiet, that is a process fact, not a vibe.",
    },
    {
      type: "checklist",
      title: "Weekly options review",
      items: [
        "Close leftover positions that already exited at the broker",
        "Filter closed trades to this week and note net P&L and win rate",
        "Group by strategy: directional, credit spread, debit spread, hedge",
        "Check open positions for expiry this week and overnight gap risk",
        "Write one rule for next week (max lots, no undefined risk, no adding)",
      ],
    },
    {
      type: "h2",
      text: "SwingTradingLog as a free option trading journal",
    },
    {
      type: "p",
      text: "SwingTradingLog is built for stocks and options. You log a position with a strategy template, keep legs together, attach a chart screenshot if you want, and see dashboard P&L as you close trades. Core features are free. There is no credit card to start, and you can export CSV or a JSON workspace backup from Settings.",
    },
    {
      type: "ul",
      items: [
        "Templates for long and short calls and puts, credit and debit spreads, and straddles",
        "Active versus closed books so open expiry risk does not hide inside realized stats",
        "Journal metrics such as P&L, win rate, and hold context on the options book",
        "CSV export and JSON backup when you want a spreadsheet snapshot",
      ],
    },
    {
      type: "h2",
      text: "Start logging the next options trade",
    },
    {
      type: "p",
      text: "Create a free account, add your next call, put, or spread with strikes and expiry filled in, and close it when you exit. After ten closed trades the journal starts answering the only question that matters: which options structures you should keep running.",
    },
    {
      type: "p",
      text: "If you also hold multi-day stock swings, keep the same Sunday review in /blog/how-to-start-a-swing-trading-journal. For PDF templates versus an online log, see /blog/trading-journal-pdf-vs-free-online-journal. You can /preview the options book before you sign in.",
    },
    {
      type: "h2",
      text: "Questions about a free option trading journal",
    },
    {
      type: "faq",
      items: OPTIONS_JOURNAL_FAQS,
    },
  ],
};
