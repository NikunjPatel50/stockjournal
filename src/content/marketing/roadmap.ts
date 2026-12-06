/** Roadmap content — Now / Next / Later columns with status. Facts only. */

export type RoadmapStatus = "live" | "in-progress" | "planned";

export type RoadmapItem = {
  title: string;
  description: string;
  status: RoadmapStatus;
};

export type RoadmapColumn = {
  id: "now" | "next" | "later";
  label: string;
  caption: string;
  items: RoadmapItem[];
};

export const ROADMAP_HERO = {
  eyebrow: "Product roadmap",
  title: "What's shipped, in progress, and planned",
  subhead:
    "Priorities in one view, updated as we ship and as you send feedback.",
} as const;

export const ROADMAP_STATUS_LABEL: Record<RoadmapStatus, string> = {
  live: "Live",
  "in-progress": "In progress",
  planned: "Planned",
};

export const ROADMAP_COLUMNS: RoadmapColumn[] = [
  {
    id: "now",
    label: "Now",
    caption: "Available today",
    items: [
      {
        title: "Dashboard, journal & settings",
        description: "KPIs, charts, trade log, risk settings, CSV and JSON export.",
        status: "live",
      },
      {
        title: "Overnight & weekend exposure",
        description: "Gap risk on open trades with weekend and holiday flags.",
        status: "live",
      },
      {
        title: "Trade cards & feedback",
        description: "Shareable closed-trade cards and in-app product feedback.",
        status: "live",
      },
    ],
  },
  {
    id: "next",
    label: "Next",
    caption: "Building now",
    items: [
      {
        title: "Risk & position-size calculator",
        description: "Size trades from stop distance and account risk.",
        status: "in-progress",
      },
      {
        title: "Live quotes on exposure",
        description: "Mark-to-market open positions on the dashboard.",
        status: "in-progress",
      },
    ],
  },
  {
    id: "later",
    label: "Later",
    caption: "On deck",
    items: [
      {
        title: "Broker connections",
        description: "Optional read-only sync.",
        status: "planned",
      },
      {
        title: "Weekly digest email",
        description: "Opt-in trades and goal summary.",
        status: "planned",
      },
      {
        title: "Mobile application",
        description: "Native iOS and Android apps.",
        status: "planned",
      },
    ],
  },
];
