export const OPTIONS_TABLE_STORAGE_KEY = "swingtradinglog_options_columns_v1";

export const OPTIONS_LOCKED_END = ["actions"] as const;

export const OPTIONS_REORDERABLE_COLUMNS = [
  { id: "underlying", label: "Underlying" },
  { id: "price", label: "Price" },
  { id: "strategy", label: "Strategy" },
  { id: "status", label: "Status" },
  { id: "entry", label: "Entry" },
  { id: "dte", label: "DTE" },
  { id: "profit", label: "Profit" },
  { id: "maxProfit", label: "Max Profit" },
  { id: "maxLoss", label: "Max Loss" },
  { id: "profitLeft", label: "Profit Left" },
  { id: "roi", label: "ROI" },
  { id: "verdict", label: "Verdict" },
  { id: "targetStop", label: "Target / Stop" },
] as const;

export type OptionsColumnId = (typeof OPTIONS_REORDERABLE_COLUMNS)[number]["id"];

export const DEFAULT_OPTIONS_COLUMN_ORDER: string[] = [
  ...OPTIONS_REORDERABLE_COLUMNS.map((column) => column.id),
  ...OPTIONS_LOCKED_END,
];

export type OptionsColumnPrefs = {
  order: string[];
  visibility: Record<string, boolean>;
};

const ALLOWED = new Set<string>(DEFAULT_OPTIONS_COLUMN_ORDER);

function defaultVisibility(): Record<string, boolean> {
  const visibility: Record<string, boolean> = { actions: true };
  for (const column of OPTIONS_REORDERABLE_COLUMNS) {
    visibility[column.id] = true;
  }
  return visibility;
}

export function defaultOptionsColumnPrefs(): OptionsColumnPrefs {
  return {
    order: [...DEFAULT_OPTIONS_COLUMN_ORDER],
    visibility: defaultVisibility(),
  };
}

export function sanitizeOptionsColumnOrder(order: string[]): string[] {
  const actionsIdx = order.indexOf("actions");
  const beforeActions = actionsIdx === -1 ? order : order.slice(0, actionsIdx);
  const afterActions = actionsIdx === -1 ? [] : order.slice(actionsIdx + 1);
  const middle = beforeActions.filter((id) => ALLOWED.has(id) && id !== "actions");
  const trailing = afterActions.filter(
    (id) => ALLOWED.has(id) && id !== "actions" && !middle.includes(id)
  );
  const seen = new Set([...middle, ...trailing]);
  const next = [...middle, ...trailing];
  for (const column of OPTIONS_REORDERABLE_COLUMNS) {
    if (seen.has(column.id)) continue;
    const defaultIndex = OPTIONS_REORDERABLE_COLUMNS.findIndex(
      (entry) => entry.id === column.id
    );
    let inserted = false;
    for (let i = defaultIndex + 1; i < OPTIONS_REORDERABLE_COLUMNS.length; i += 1) {
      const after = OPTIONS_REORDERABLE_COLUMNS[i]?.id;
      const at = after ? next.indexOf(after) : -1;
      if (at >= 0) {
        next.splice(at, 0, column.id);
        inserted = true;
        break;
      }
    }
    if (!inserted) next.push(column.id);
  }
  return [...next, ...OPTIONS_LOCKED_END];
}

export function visibleOptionsColumns(prefs: OptionsColumnPrefs): OptionsColumnId[] {
  return sanitizeOptionsColumnOrder(prefs.order).filter(
    (id): id is OptionsColumnId => id !== "actions" && prefs.visibility[id] !== false
  );
}

export function loadOptionsColumnPrefs(): OptionsColumnPrefs {
  if (typeof window === "undefined") return defaultOptionsColumnPrefs();
  try {
    const raw = localStorage.getItem(OPTIONS_TABLE_STORAGE_KEY);
    if (!raw) return defaultOptionsColumnPrefs();
    const parsed = JSON.parse(raw) as OptionsColumnPrefs;
    const base = defaultOptionsColumnPrefs();
    return {
      order: sanitizeOptionsColumnOrder(parsed.order ?? base.order),
      visibility: { ...base.visibility, ...(parsed.visibility ?? {}), actions: true },
    };
  } catch {
    return defaultOptionsColumnPrefs();
  }
}

export function saveOptionsColumnPrefs(prefs: OptionsColumnPrefs) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    OPTIONS_TABLE_STORAGE_KEY,
    JSON.stringify({
      order: sanitizeOptionsColumnOrder(prefs.order),
      visibility: { ...prefs.visibility, actions: true },
    })
  );
}

export function moveOptionsColumn(
  order: string[],
  columnId: string,
  direction: "up" | "down"
): string[] {
  const middle = sanitizeOptionsColumnOrder(order).filter((id) => id !== "actions");
  const index = middle.indexOf(columnId);
  if (index === -1) return sanitizeOptionsColumnOrder(order);
  const swap = direction === "up" ? index - 1 : index + 1;
  if (swap < 0 || swap >= middle.length) return sanitizeOptionsColumnOrder(order);
  const next = [...middle];
  [next[index], next[swap]] = [next[swap], next[index]];
  return [...next, ...OPTIONS_LOCKED_END];
}
