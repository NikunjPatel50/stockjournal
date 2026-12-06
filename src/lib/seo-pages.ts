import type { Metadata } from "next";
import type { BlogPost } from "@/lib/blog-posts";
import { absoluteUrl, buildPageMetadata } from "@/lib/site";

export type SeoPageId =
  | "home"
  | "features"
  | "preview"
  | "pricing"
  | "roadmap"
  | "faq"
  | "login"
  | "blog"
  | "tradingGuides"
  | "riskCalculator"
  | "changelog"
  | "privacy"
  | "terms"
  | "dashboard"
  | "journal"
  | "analytics"
  | "calendar"
  | "goals"
  | "settings"
  | "feedback"
  | "admin"
  | "screener"
  | "paperTrading"
  | "share";

export type SeoPageConfig = {
  title: string;
  description: string;
  keywords: string[];
  path: string;
  absoluteTitle?: boolean;
  noIndex?: boolean;
};

/** Central SEO copy and keywords — one place per public route. */
export const SEO_PAGES: Record<SeoPageId, SeoPageConfig> = {
  home: {
    path: "/",
    title: "Free Swing Trading Journal for Stocks & Options | SwingTradingLog",
    description:
      "A free swing trading journal for stocks and options. Track P&L, overnight gap risk, and closed-trade backups. No credit card needed.",
    keywords: [
      "trading journal",
      "free trading journal",
      "option trading journal",
      "free option trading journal",
      "trading journal free",
      "trading journal pdf",
      "best trading journal",
      "stock trading journal",
      "day trading journal",
      "trading journal app",
      "online trading journal",
      "trading journal book",
      "journal de trading",
      "trading app",
      "SwingTradingLog",
    ],
    absoluteTitle: true,
  },
  features: {
    path: "/features",
    title: "Features for Stocks & Options",
    description:
      "See what ships free: trade logging with chart screenshots, dashboard P&L, overnight gap risk, shareable closed-trade cards, CSV export, and JSON backup.",
    keywords: [
      "trading app",
      "trading journal features",
      "trading chart",
      "stock trading journal",
      "option trading journal",
      "dashboard analytics",
      "overnight gap risk",
      "online trading tools",
      "SwingTradingLog",
    ],
  },
  preview: {
    path: "/preview",
    title: "App Preview",
    description:
      "Preview the SwingTradingLog dashboard, equity curve, weekly P&L, journal, and goals before you create a free account.",
    keywords: [
      "trading app preview",
      "trading chart",
      "trading analytics",
      "stock trading dashboard",
      "equity curve",
      "weekly P&L",
      "online trading journal demo",
      "SwingTradingLog demo",
    ],
  },
  pricing: {
    path: "/pricing",
    title: "Free Pricing, No Credit Card",
    description:
      "SwingTradingLog is free: dashboard P&L, journal, overnight gap risk, CSV export, JSON backup, and shareable closed-trade cards. No credit card required.",
    keywords: [
      "free trading journal",
      "trading journal free",
      "best trading journal",
      "trading journal pdf",
      "trading journal pricing",
      "online trading journal",
      "no credit card",
      "SwingTradingLog pricing",
    ],
  },
  roadmap: {
    path: "/roadmap",
    title: "Product Roadmap",
    description:
      "See what’s shipped in SwingTradingLog and what we’re building next: live quotes, risk calculator, mobile apps, and broker integrations.",
    keywords: [
      "SwingTradingLog roadmap",
      "product roadmap",
      "trading journal updates",
      "upcoming features",
    ],
  },
  faq: {
    path: "/faq",
    title: "FAQ",
    description:
      "Answers about the free swing trading journal and option trading journal: assets supported, CSV and JSON backup, overnight gap risk, share cards, and what you get at sign-up.",
    keywords: [
      "trading journal pdf",
      "free option trading journal",
      "option trading journal",
      "best trading journal",
      "free trading journal",
      "trading journal free",
      "stock trading journal",
      "day trading journal",
      "trading journal app",
      "online trading journal",
      "SwingTradingLog help",
    ],
  },
  login: {
    path: "/login",
    title: "Sign in",
    description:
      "Sign in to your free SwingTradingLog trading journal. Track trades, analytics, and goals.",
    keywords: [
      "sign in",
      "login",
      "trading journal login",
      "SwingTradingLog account",
      "free trading journal",
    ],
    noIndex: true,
  },
  blog: {
    path: "/blog",
    title: "Swing Trading Blog",
    description:
      "Guides on swing trading, a free option trading journal, journals vs spreadsheets, risk, and weekly review. Written for traders using a free trade log.",
    keywords: [
      "what is swing trading",
      "swing trading strategy",
      "swing trading stocks",
      "stocks for swing trading",
      "day trading",
      "intraday trading",
      "option trading",
      "free option trading journal",
      "options trading journal",
      "swing trading blog",
      "trading journal tips",
      "SwingTradingLog",
    ],
  },
  tradingGuides: {
    path: "/trading-guides",
    title: "Trading Guides",
    description:
      "Free swing trading guides: option trading journal setup, risk management, and performance review workflows from SwingTradingLog.",
    keywords: [
      "free option trading journal",
      "swing trading guides",
      "trading journal setup",
      "risk management",
      "position sizing",
      "trade review workflow",
      "swing trading resources",
      "SwingTradingLog",
    ],
  },
  riskCalculator: {
    path: "/risk-calculator",
    title: "Position Size Calculator",
    description:
      "Free position size calculator for swing traders. Size trades by risk, stop loss, and account size.",
    keywords: [
      "position size calculator",
      "risk calculator",
      "stop loss calculator",
      "R multiple",
      "swing trading risk",
      "trade sizing",
      "SwingTradingLog",
    ],
  },
  changelog: {
    path: "/changelog",
    title: "Changelog",
    description:
      "See what's new in SwingTradingLog: journal updates, dashboard analytics, and feature releases.",
    keywords: [
      "SwingTradingLog changelog",
      "product updates",
      "trading journal features",
      "release notes",
    ],
    noIndex: true,
  },
  privacy: {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "How SwingTradingLog collects, uses, and protects your account and journal data.",
    keywords: [
      "privacy policy",
      "data protection",
      "trading journal privacy",
      "SwingTradingLog",
    ],
  },
  terms: {
    path: "/terms",
    title: "Terms of Service",
    description:
      "Terms for using the SwingTradingLog trading journal and related services.",
    keywords: [
      "terms of service",
      "user agreement",
      "trading journal terms",
      "SwingTradingLog",
    ],
  },
  dashboard: {
    path: "/dashboard",
    title: "Dashboard",
    description:
      "Trading performance dashboard: KPIs, equity curve, overnight exposure, and P&L.",
    keywords: [
      "trading dashboard",
      "P&L dashboard",
      "equity curve",
      "win rate",
      "profit factor",
      "overnight exposure",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
  journal: {
    path: "/journal",
    title: "Journal",
    description: "Log and review trades in your SwingTradingLog journal.",
    keywords: [
      "trade journal",
      "trade log",
      "log trades",
      "trade notes",
      "trade tags",
      "SwingTradingLog journal",
    ],
    noIndex: true,
  },
  analytics: {
    path: "/analytics",
    title: "Analytics",
    description:
      "Trading analytics: weekly P&L, breakdowns, and trade stats.",
    keywords: [
      "trade analytics",
      "weekly P&L",
      "performance stats",
      "trading reports",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
  calendar: {
    path: "/calendar",
    title: "Calendar",
    description:
      "Monthly and yearly P&L calendar for closed swing trades with weekly summaries.",
    keywords: [
      "trading calendar",
      "P&L calendar",
      "daily trading P&L",
      "swing trading journal",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
  goals: {
    path: "/goals",
    title: "Goals",
    description: "Track trading goals and discipline in SwingTradingLog.",
    keywords: [
      "trading goals",
      "discipline tracker",
      "process goals",
      "profit targets",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
  settings: {
    path: "/settings",
    title: "Settings",
    description: "Account, risk, and data settings for your trading journal.",
    keywords: [
      "trading journal settings",
      "risk settings",
      "CSV export",
      "data backup",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
  feedback: {
    path: "/feedback",
    title: "Feedback",
    description: "Suggest features and improvements for SwingTradingLog.",
    keywords: [
      "product feedback",
      "feature request",
      "SwingTradingLog feedback",
    ],
    noIndex: true,
  },
  admin: {
    path: "/admin",
    title: "Admin",
    description: "SwingTradingLog admin panel.",
    keywords: ["admin"],
    noIndex: true,
  },
  screener: {
    path: "/screener",
    title: "Screener",
    description: "Indian sector and stock performance screener.",
    keywords: ["screener", "indian sectors"],
    noIndex: true,
  },
  paperTrading: {
    path: "/paper-trading",
    title: "Paper Trading",
    description: "Private paper trading workspace for simulated trades.",
    keywords: ["paper trading", "simulated trades"],
    noIndex: true,
  },
  share: {
    path: "/share",
    title: "Shared trade",
    description: "Trade shared from SwingTradingLog.",
    keywords: [
      "shared trade",
      "trade card",
      "trade screenshot",
      "SwingTradingLog",
    ],
    noIndex: true,
  },
};

export function getSeoMetadata(
  pageId: SeoPageId,
  overrides?: Partial<SeoPageConfig> & {
    openGraphTitle?: string;
    image?: string;
  }
): Metadata {
  const config = { ...SEO_PAGES[pageId], ...overrides };
  const { openGraphTitle, image, ...page } = config;

  return buildPageMetadata({
    title: page.title,
    description: page.description,
    path: page.path,
    absoluteTitle: page.absoluteTitle,
    noIndex: page.noIndex,
    openGraphTitle,
    image,
  });
}

function titleWithoutBrand(title: string) {
  return title.replace(/\s*[|·]\s*SwingTradingLog\s*$/i, "").trim();
}

export function getBlogPostMetadata(post: BlogPost): Metadata {
  const title = titleWithoutBrand(post.seo?.metaTitle ?? post.title);
  const description = post.seo?.metaDescription ?? post.description;
  const path = `/blog/${post.slug}`;
  const metadata = buildPageMetadata({
    title,
    description,
    path,
    image: absoluteUrl(post.coverImage.src),
  });

  return {
    ...metadata,
    keywords: post.seo?.keywords,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.publishedAt,
      authors: ["SwingTradingLog"],
      tags: post.tags,
    },
  };
}
