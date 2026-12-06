import {
  OPTIONS_LOG_TEMPLATES,
  type OptionsTemplateId,
} from "@/lib/options-trade-form";

/** Strategies shown on the log form before the user customizes the row. */
const DEFAULT_VISIBLE_TEMPLATE_IDS: OptionsTemplateId[] = [
  "long_call",
  "long_put",
  "short_call",
  "short_put",
  "bull_put_spread",
  "bear_call_spread",
  "iron_condor",
];

const TEMPLATE_IDS = new Set<string>(
  OPTIONS_LOG_TEMPLATES.map((template) => template.id)
);

export type OptionsLogStrategy = {
  id: string;
  /** User-chosen label. Built-in rows use the catalog name when this is empty. */
  name?: string;
  baseTemplateId: OptionsTemplateId;
};

export function isOptionsTemplateId(value: string): value is OptionsTemplateId {
  return TEMPLATE_IDS.has(value);
}

export function defaultOptionsLogStrategies(): OptionsLogStrategy[] {
  return DEFAULT_VISIBLE_TEMPLATE_IDS.map((id) => ({
    id,
    baseTemplateId: id,
  }));
}

export function optionsLogStrategyLabel(strategy: OptionsLogStrategy): string {
  if (strategy.name?.trim()) return strategy.name.trim();
  return (
    OPTIONS_LOG_TEMPLATES.find((template) => template.id === strategy.baseTemplateId)
      ?.strategyName ?? strategy.baseTemplateId
  );
}

export function normalizeOptionsLogStrategies(raw: unknown): OptionsLogStrategy[] {
  if (!Array.isArray(raw)) return defaultOptionsLogStrategies();

  const next: OptionsLogStrategy[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      id?: unknown;
      name?: unknown;
      baseTemplateId?: unknown;
    };
    if (typeof row.baseTemplateId !== "string" || !isOptionsTemplateId(row.baseTemplateId)) {
      continue;
    }
    const id =
      typeof row.id === "string" && row.id.trim() ? row.id.trim() : row.baseTemplateId;
    if (next.some((strategy) => strategy.id === id)) continue;
    const name =
      typeof row.name === "string" && row.name.trim() ? row.name.trim() : undefined;
    next.push({ id, baseTemplateId: row.baseTemplateId, name });
  }
  return next;
}
