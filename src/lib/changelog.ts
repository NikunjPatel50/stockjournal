export type ChangelogShotId =
  | "stock-row-exit"
  | "options-row-exit"
  | "exit-toast"
  | "stock-edit-close"
  | "options-edit-close"
  | "instrument-switch";

export type ChangelogStep = {
  title: string;
  body: string;
  /** Built-in illustrated screenshot. */
  shot?: ChangelogShotId;
  /** Real screenshot under `/public/changelog/`. Takes precedence over `shot`. */
  image?: string;
};

export type ChangelogEntry = {
  id: string;
  date: string;
  title: string;
  summary: string;
  tag: "New" | "Improved" | "Fixed";
  steps: ChangelogStep[];
};

/** Newest first. The first id drives the unread dot on the header button. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: "2026-11-04-options-supertrend-screener",
    date: "2026-11-04",
    title: "Supertrend 1H options screener",
    summary:
      "A second F&O scan lists stocks whose 1-hour Supertrend (length 20, factor 10) flipped in the last 6 trading hours, with a green or red line for the new direction.",
    tag: "New",
    steps: [
      {
        title: "Open Supertrend 1H",
        body: "In Options → Screener, switch to Supertrend 1H. It scans every NSE F&O stock and keeps a name when Supertrend flipped on a closed 1-hour candle in the last 6 trading hours. Green is a new uptrend; red is a new downtrend. The chart button opens that symbol on a 1-hour TradingView chart.",
      },
    ],
  },
  {
    id: "2026-10-29-options-screener",
    date: "2026-10-29",
    title: "Options screener",
    summary:
      "The Options book now has its own Screener. It scans only NSE F&O stocks.",
    tag: "New",
    steps: [
      {
        title: "Open Screener in Options",
        body: "Switch to Options, then open Screener. A stock is listed only when price is above the 20, 50, and 200 EMAs, those averages are stacked, RSI is above 60, and the latest candle breaks the 20-day high on at least 1.5× volume.",
      },
    ],
  },
  {
    id: "2026-10-29-instrument-switch",
    date: "2026-10-29",
    title: "Refreshed Stocks / Options switch",
    summary:
      "The switch in the header is cleaner, and each mode now has its own color so you always know which journal you are in.",
    tag: "Improved",
    steps: [
      {
        title: "Pick a journal",
        body: "Green means Stocks, violet means Options. Your filters stay as they were when you switch.",
        shot: "instrument-switch",
      },
    ],
  },
  {
    id: "2026-10-27-close-trade-edit",
    date: "2026-10-27",
    title: "Close trade from the edit screen",
    summary:
      "Open any active trade and close it in one click. The live price is filled in for you.",
    tag: "New",
    steps: [
      {
        title: "Stocks: open the trade",
        body: "Click the pencil on an active trade. Under Exit date you will see a Close trade button.",
        shot: "stock-edit-close",
      },
      {
        title: "Options: open the position",
        body: "Click the pencil on an open position. Close trade sits under the Closed date and fills every leg's close premium from the live option chain.",
        shot: "options-edit-close",
      },
    ],
  },
  {
    id: "2026-10-27-one-click-exit",
    date: "2026-10-27",
    title: "One-click Exit in the journal tables",
    summary:
      "Every open stock and options position now has an Exit button. It books the trade at the live price right away.",
    tag: "New",
    steps: [
      {
        title: "Find Exit in Actions",
        body: "The green exit icon is the first action on every open stock row.",
        shot: "stock-row-exit",
      },
      {
        title: "Same for options",
        body: "Options use the live premium of each leg, so the booked P&L matches what the row was showing.",
        shot: "options-row-exit",
      },
      {
        title: "Done",
        body: "The trade moves to Closed with exit price, exit time, and P&L filled in. If no live price has loaded yet, nothing is closed.",
        shot: "exit-toast",
      },
    ],
  },
];

export const LATEST_CHANGELOG_ID = CHANGELOG[0]?.id ?? "";
