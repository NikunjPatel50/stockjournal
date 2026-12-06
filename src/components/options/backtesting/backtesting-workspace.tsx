"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Copy, Plus, Trash2 } from "lucide-react";
import { ComparePanel, ResultsPanel } from "@/components/options/backtesting/results-panel";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Progress, ProgressIndicator, ProgressTrack } from "@/components/ui/progress";
import { createStrategyConfig } from "@/lib/backtest/defaults";
import { strategyPayoff } from "@/lib/backtest/payoff";
import { loadBacktestStore, recordRun, saveBacktestStore, saveStrategy } from "@/lib/backtest/storage";
import { BACKTEST_TEMPLATES, legsFromTemplate } from "@/lib/backtest/templates";
import {
  BACKTEST_UNDERLYINGS,
  type BacktestLeg,
  type BacktestRun,
  type BacktestStore,
  type BacktestStrategyConfig,
  type ExpiryCycle,
  type ExpirySlot,
  type OptionRight,
  type RiskMode,
  type StrikeMode,
} from "@/lib/backtest/types";
import { validateStrategy } from "@/lib/backtest/validate";
import { executeBacktest } from "@/services/backtest";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

type View = "builder" | "history" | "compare";

const fieldClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const labelClass = "text-[10px] font-medium uppercase tracking-wide text-muted-foreground";

function inr(value: number) {
  const formatted = Math.abs(value).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  return `${value < 0 ? "-" : ""}₹${formatted}`;
}

export function BacktestingWorkspace() {
  const [store, setStore] = useState<BacktestStore | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BacktestStrategyConfig | null>(null);
  const [view, setView] = useState<View>("builder");
  const [query, setQuery] = useState("");
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [runError, setRunError] = useState<string | null>(null);
  const [historyVersion, setHistoryVersion] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const loaded = loadBacktestStore();
    setStore(loaded);
    const first = loaded.strategies[0];
    if (first) {
      setSelectedId(first.config.id);
      setDraft(structuredClone(first.config));
      setActiveRunId(loaded.runs.find((run) => run.strategyId === first.config.id)?.id ?? null);
    }
  }, []);

  useEffect(() => {
    if (store) saveBacktestStore(store);
  }, [store]);

  const strategies = store?.strategies ?? [];
  const runs = store?.runs ?? [];
  const visible = strategies.filter((strategy) => {
    const blob = `${strategy.config.name} ${strategy.config.underlying} ${strategy.config.tags.join(" ")}`.toLowerCase();
    return blob.includes(query.trim().toLowerCase());
  });
  const errors = draft ? validateStrategy(draft) : [];
  const activeRun = runs.find((run) => run.id === activeRunId) ?? null;
  const payoff = useMemo(() => (draft ? strategyPayoff(draft) : []), [draft]);
  const saved = strategies.find((strategy) => strategy.config.id === selectedId);

  function updateDraft(patch: Partial<BacktestStrategyConfig>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function selectStrategy(id: string) {
    const strategy = strategies.find((item) => item.config.id === id);
    if (!strategy || !store) return;
    setSelectedId(id);
    setHistoryVersion(strategy.version);
    setDraft(structuredClone(strategy.config));
    setActiveRunId(store.runs.find((run) => run.strategyId === id)?.id ?? null);
    setView("builder");
  }

  function persist(next: BacktestStore) {
    setStore(next);
  }

  function addStrategy() {
    if (!store) return;
    const config = createStrategyConfig({
      name: "New strategy",
      legs: legsFromTemplate("short_straddle"),
    });
    const next = saveStrategy(store, config);
    persist(next);
    setSelectedId(config.id);
    setDraft(config);
    setActiveRunId(null);
  }

  function duplicateStrategy(id: string) {
    if (!store) return;
    const source = store.strategies.find((item) => item.config.id === id);
    if (!source) return;
    const config = createStrategyConfig({
      ...structuredClone(source.config),
      id: crypto.randomUUID(),
      name: `${source.config.name} copy`,
    });
    persist(saveStrategy(store, config));
    setSelectedId(config.id);
    setDraft(config);
  }

  function deleteStrategy(id: string) {
    if (!store) return;
    if (!window.confirm("Delete this strategy? Past runs stay in history.")) return;
    const next = {
      ...store,
      strategies: store.strategies.filter((item) => item.config.id !== id),
    };
    persist(next);
    if (selectedId === id) {
      const fallback = next.strategies[0];
      setSelectedId(fallback?.config.id ?? null);
      setDraft(fallback ? structuredClone(fallback.config) : null);
    }
  }

  function renameStrategy(id: string, name: string) {
    if (!store) return;
    const strategy = store.strategies.find((item) => item.config.id === id);
    if (!strategy) return;
    const config = { ...strategy.config, name };
    persist(saveStrategy(store, config));
    if (selectedId === id) setDraft(config);
  }

  function saveDraft() {
    if (!store || !draft) return;
    persist(saveStrategy(store, draft));
  }

  function loadVersion(version: number) {
    const snapshot = saved?.versions.find((item) => item.version === version);
    if (!snapshot) return;
    setHistoryVersion(version);
    setDraft(structuredClone(snapshot.config));
  }

  async function runDraft() {
    if (!store || !draft || errors.length > 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setProgress(0);
    setRunError(null);
    const savedStore = saveStrategy(store, draft);
    try {
      const result = await executeBacktest(draft, {
        signal: controller.signal,
        onProgress: (update) => {
          setProgress(update.total === 0 ? 0 : Math.round((update.done / update.total) * 100));
        },
      });
      const version = savedStore.strategies.find((item) => item.config.id === draft.id)?.version ?? 1;
      const run: BacktestRun = {
        id: crypto.randomUUID(),
        strategyId: draft.id,
        strategyName: draft.name,
        version,
        config: structuredClone(draft),
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        result,
      };
      const next = recordRun(savedStore, run);
      persist(next);
      setActiveRunId(run.id);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setRunError("Backtest cancelled.");
      } else {
        setRunError(error instanceof Error ? error.message : "Backtest failed.");
      }
      persist(savedStore);
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function duplicateRun(run: BacktestRun) {
    if (!store) return;
    const config = createStrategyConfig({
      ...structuredClone(run.config),
      id: crypto.randomUUID(),
      name: `${run.strategyName} copy`,
    });
    persist(saveStrategy(store, config));
    setSelectedId(config.id);
    setDraft(config);
    setView("builder");
  }

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 4) return current;
      return [...current, id];
    });
  }

  if (!store) {
    return <p className="p-6 text-sm text-muted-foreground">Loading backtests…</p>;
  }

  if (!draft) {
    return (
      <div className="p-6">
        <p className="mb-3 text-sm text-muted-foreground">No saved strategies yet.</p>
        <Button type="button" onClick={addStrategy}>
          New strategy
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-3 py-4 sm:px-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Backtesting</h1>
          <p className="text-sm text-muted-foreground">
            Index option strategies on sample history. Swap the data adapter when a live feed is ready.
          </p>
        </div>
        <div className="flex rounded-lg border border-border p-0.5" role="tablist" aria-label="Backtesting views">
          {(
            [
              ["builder", "Builder"],
              ["history", "Backtests"],
              ["compare", "Compare"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm",
                view === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {view === "history" ? (
        <RunHistory
          runs={runs}
          onOpen={(run) => {
            setActiveRunId(run.id);
            const strategy = strategies.find((item) => item.config.id === run.strategyId);
            if (strategy) {
              setSelectedId(strategy.config.id);
              setDraft(structuredClone(run.config));
            }
            setView("builder");
          }}
          onDuplicate={duplicateRun}
          onCompare={toggleCompare}
          compareIds={compareIds}
        />
      ) : null}

      {view === "compare" ? (
        <ComparePanel runs={runs.filter((run) => compareIds.includes(run.id)).slice(0, 4)} />
      ) : null}

      {view === "builder" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_24rem]">
          <aside className="space-y-2 rounded-xl border border-border bg-card/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Strategies</h2>
              <Button type="button" size="sm" onClick={addStrategy}>
                <Plus />
                New
              </Button>
            </div>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search strategies"
              className={fieldClass}
            />
            {visible.length === 0 ? (
              <p className="text-xs text-muted-foreground">No strategies match.</p>
            ) : (
              <ul className="space-y-1">
                {visible.map((strategy) => (
                  <li key={strategy.config.id}>
                    <div
                      className={cn(
                        "rounded-lg border px-2 py-1.5",
                        strategy.config.id === selectedId ? "border-primary/40 bg-primary/5" : "border-transparent hover:bg-muted/40"
                      )}
                    >
                      <button
                        type="button"
                        className="w-full text-left"
                        onClick={() => selectStrategy(strategy.config.id)}
                      >
                        <span className="block truncate text-sm font-medium">{strategy.config.name}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {strategy.config.underlying}
                          {strategy.lastRunAt
                            ? ` · ${strategy.lastRunAt.slice(0, 10)}`
                            : " · no run"}
                        </span>
                        <span className={cn("block text-[11px]", NUMERIC_CLASS, strategy.lastNetPnl != null && strategy.lastNetPnl < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                          {strategy.lastNetPnl == null ? "—" : inr(strategy.lastNetPnl)}
                        </span>
                      </button>
                      <div className="mt-1 flex gap-1">
                        <button type="button" className="text-[11px] text-muted-foreground hover:text-foreground" onClick={() => duplicateStrategy(strategy.config.id)}>
                          Duplicate
                        </button>
                        <button type="button" className="text-[11px] text-muted-foreground hover:text-foreground" onClick={() => {
                          const name = window.prompt("Rename strategy", strategy.config.name);
                          if (name?.trim()) renameStrategy(strategy.config.id, name.trim());
                        }}>
                          Rename
                        </button>
                        <button type="button" className="text-[11px] text-rose-600" onClick={() => deleteStrategy(strategy.config.id)} aria-label={`Delete ${strategy.config.name}`}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="space-y-4 rounded-xl border border-border p-3 sm:p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={labelClass}>Name</span>
                <input className={fieldClass} value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} />
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Tags</span>
                <input
                  className={fieldClass}
                  value={draft.tags.join(", ")}
                  onChange={(event) =>
                    updateDraft({
                      tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean),
                    })
                  }
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className={labelClass}>Description</span>
                <input className={fieldClass} value={draft.description} onChange={(event) => updateDraft({ description: event.target.value })} />
              </label>
            </div>

            <div className="flex flex-wrap gap-1">
              {BACKTEST_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                  onClick={() => updateDraft({ legs: legsFromTemplate(template.id) })}
                >
                  {template.name}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1">
                <span className={labelClass}>Underlying</span>
                <select className={fieldClass} value={draft.underlying} onChange={(event) => updateDraft({ underlying: event.target.value as BacktestStrategyConfig["underlying"] })}>
                  {BACKTEST_UNDERLYINGS.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Expiry</span>
                <select className={fieldClass} value={draft.expiryCycle} onChange={(event) => updateDraft({ expiryCycle: event.target.value as ExpiryCycle })}>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Sizing</span>
                <select
                  className={fieldClass}
                  value={draft.sizing.mode}
                  onChange={(event) =>
                    updateDraft({ sizing: { ...draft.sizing, mode: event.target.value as "lots" | "capital_pct" } })
                  }
                >
                  <option value="lots">Fixed lots</option>
                  <option value="capital_pct">% of capital</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Start</span>
                <input type="date" className={fieldClass} value={draft.startDate} onChange={(event) => updateDraft({ startDate: event.target.value })} />
              </label>
              <label className="space-y-1">
                <span className={labelClass}>End</span>
                <input type="date" className={fieldClass} value={draft.endDate} onChange={(event) => updateDraft({ endDate: event.target.value })} />
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Capital</span>
                <input type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={draft.capital} onChange={(event) => updateDraft({ capital: Number(event.target.value) })} />
              </label>
              {draft.sizing.mode === "lots" ? (
                <label className="space-y-1">
                  <span className={labelClass}>Lots</span>
                  <input type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={draft.sizing.lots} onChange={(event) => updateDraft({ sizing: { ...draft.sizing, lots: Number(event.target.value) } })} />
                </label>
              ) : (
                <label className="space-y-1">
                  <span className={labelClass}>Capital %</span>
                  <input type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={draft.sizing.capitalPct} onChange={(event) => updateDraft({ sizing: { ...draft.sizing, capitalPct: Number(event.target.value) } })} />
                </label>
              )}
              <label className="space-y-1">
                <span className={labelClass}>Entry</span>
                <input type="time" className={fieldClass} value={draft.entry.time} onChange={(event) => updateDraft({ entry: { ...draft.entry, time: event.target.value } })} />
              </label>
              <label className="space-y-1">
                <span className={labelClass}>Exit</span>
                <input type="time" className={fieldClass} value={draft.exit.time} onChange={(event) => updateDraft({ exit: { ...draft.exit, time: event.target.value } })} />
              </label>
            </div>

            <fieldset className="space-y-2">
              <legend className={labelClass}>Days and expiry filter</legend>
              <div className="flex flex-wrap gap-1">
                {[
                  [1, "Mon"],
                  [2, "Tue"],
                  [3, "Wed"],
                  [4, "Thu"],
                  [5, "Fri"],
                ].map(([day, label]) => {
                  const selected = draft.entry.days.includes(Number(day));
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={selected}
                      className={cn("rounded-md border px-2 py-1 text-xs", selected ? "border-primary bg-primary/10" : "border-border")}
                      onClick={() => {
                        const days = selected
                          ? draft.entry.days.filter((item) => item !== day)
                          : [...draft.entry.days, Number(day)].sort();
                        updateDraft({ entry: { ...draft.entry, days } });
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <select className={fieldClass} value={draft.entry.expiryDay} onChange={(event) => updateDraft({ entry: { ...draft.entry, expiryDay: event.target.value as BacktestStrategyConfig["entry"]["expiryDay"] } })}>
                <option value="any">Any session</option>
                <option value="expiry">Expiry days only</option>
                <option value="non_expiry">Non-expiry days</option>
              </select>
            </fieldset>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Legs</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateDraft({
                      legs: [
                        ...draft.legs,
                        {
                          id: crypto.randomUUID(),
                          action: "SELL",
                          optionType: "CE",
                          strike: { mode: "offset", offset: 0 },
                          lots: 1,
                          expiry: "current",
                        },
                      ],
                    })
                  }
                >
                  Add leg
                </Button>
              </div>
              {draft.legs.length === 0 ? (
                <p className="text-xs text-muted-foreground">Add a leg or pick a template.</p>
              ) : (
                draft.legs.map((leg, index) => (
                  <LegEditor
                    key={leg.id}
                    leg={leg}
                    onChange={(next) =>
                      updateDraft({
                        legs: draft.legs.map((item) => (item.id === leg.id ? next : item)),
                      })
                    }
                    onRemove={() => updateDraft({ legs: draft.legs.filter((item) => item.id !== leg.id) })}
                    onMove={(direction) => {
                      const target = index + direction;
                      if (target < 0 || target >= draft.legs.length) return;
                      const legs = [...draft.legs];
                      const [item] = legs.splice(index, 1);
                      legs.splice(target, 0, item);
                      updateDraft({ legs });
                    }}
                  />
                ))
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <RiskField
                label="Stop-loss"
                rule={draft.exit.stopLoss}
                onChange={(stopLoss) => updateDraft({ exit: { ...draft.exit, stopLoss } })}
              />
              <RiskField
                label="Target"
                rule={draft.exit.target}
                onChange={(target) => updateDraft({ exit: { ...draft.exit, target } })}
              />
              <label className="space-y-1 text-xs">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.exit.trailing.enabled}
                    onChange={(event) =>
                      updateDraft({
                        exit: { ...draft.exit, trailing: { ...draft.exit.trailing, enabled: event.target.checked } },
                      })
                    }
                  />
                  Trailing stop (₹)
                </span>
                <span className="grid grid-cols-2 gap-2">
                  <input type="number" aria-label="Trail activation" className={fieldClass} value={draft.exit.trailing.activateAfter} onChange={(event) => updateDraft({ exit: { ...draft.exit, trailing: { ...draft.exit.trailing, activateAfter: Number(event.target.value) } } })} />
                  <input type="number" aria-label="Trail distance" className={fieldClass} value={draft.exit.trailing.trailBy} onChange={(event) => updateDraft({ exit: { ...draft.exit, trailing: { ...draft.exit.trailing, trailBy: Number(event.target.value) } } })} />
                </span>
              </label>
              <label className="space-y-1 text-xs">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.reentry.enabled}
                    onChange={(event) => updateDraft({ reentry: { ...draft.reentry, enabled: event.target.checked } })}
                  />
                  Re-entry after stop
                </span>
                <input type="number" aria-label="Maximum re-entries" className={fieldClass} value={draft.reentry.maxCount} onChange={(event) => updateDraft({ reentry: { ...draft.reentry, maxCount: Number(event.target.value) } })} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={draft.exit.combinedSl.enabled} onChange={(event) => updateDraft({ exit: { ...draft.exit, combinedSl: { ...draft.exit.combinedSl, enabled: event.target.checked } } })} />
                  Combined MTM stop (₹)
                </span>
                <input type="number" className={fieldClass} value={draft.exit.combinedSl.value} onChange={(event) => updateDraft({ exit: { ...draft.exit, combinedSl: { ...draft.exit.combinedSl, value: Number(event.target.value) } } })} />
              </label>
              <label className="space-y-1 text-xs">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={draft.exit.combinedTarget.enabled} onChange={(event) => updateDraft({ exit: { ...draft.exit, combinedTarget: { ...draft.exit.combinedTarget, enabled: event.target.checked } } })} />
                  Combined MTM target (₹)
                </span>
                <input type="number" className={fieldClass} value={draft.exit.combinedTarget.value} onChange={(event) => updateDraft({ exit: { ...draft.exit, combinedTarget: { ...draft.exit.combinedTarget, value: Number(event.target.value) } } })} />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <NumberField label="Brokerage / order" value={draft.costs.brokeragePerOrder} onChange={(brokeragePerOrder) => updateDraft({ costs: { ...draft.costs, brokeragePerOrder } })} />
              <NumberField label="STT %" value={draft.costs.sttPct} onChange={(sttPct) => updateDraft({ costs: { ...draft.costs, sttPct } })} />
              <NumberField label="Exchange %" value={draft.costs.exchangePct} onChange={(exchangePct) => updateDraft({ costs: { ...draft.costs, exchangePct } })} />
              <NumberField label="Slippage pts" value={draft.costs.slippagePoints} onChange={(slippagePoints) => updateDraft({ costs: { ...draft.costs, slippagePoints } })} />
            </div>

            {errors.length > 0 ? (
              <ul className="space-y-1 text-xs text-rose-600" role="alert">
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            ) : null}
            {runError ? <p className="text-xs text-rose-600">{runError}</p> : null}
            {running ? (
              <Progress value={progress}>
                <ProgressTrack className="h-1">
                  <ProgressIndicator />
                </ProgressTrack>
              </Progress>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={saveDraft}>Save</Button>
              <Button type="button" disabled={running || errors.length > 0} onClick={() => void runDraft()}>
                {running ? `Running ${progress}%` : "Run backtest"}
              </Button>
              {running ? (
                <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()}>
                  Cancel
                </Button>
              ) : null}
            </div>

            {saved && saved.versions.length > 0 ? (
              <label className="block space-y-1">
                <span className={labelClass}>Version history</span>
                <select className={fieldClass} value={historyVersion ?? saved.version} onChange={(event) => loadVersion(Number(event.target.value))}>
                  {saved.versions.map((version) => (
                    <option key={version.version} value={version.version}>
                      v{version.version} · {version.savedAt.slice(0, 16).replace("T", " ")}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div>
              <p className={labelClass}>Expiry payoff</p>
              <ChartContainer config={{ pnl: { label: "P&L", color: "#10b981" } }} className="aspect-auto h-44">
                <AreaChart data={payoff}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="spot" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={56} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area dataKey="pnl" stroke="#10b981" fill="#10b98133" isAnimationActive={false} />
                </AreaChart>
              </ChartContainer>
            </div>
          </section>

          <div className="xl:sticky xl:top-4">
            <ResultsPanel run={activeRun} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="space-y-1">
      <span className={labelClass}>{label}</span>
      <input type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function RiskField({
  label,
  rule,
  onChange,
}: {
  label: string;
  rule: { enabled: boolean; mode: RiskMode; value: number };
  onChange: (rule: { enabled: boolean; mode: RiskMode; value: number }) => void;
}) {
  return (
    <label className="space-y-1 text-xs">
      <span className="flex items-center gap-2">
        <input type="checkbox" checked={rule.enabled} onChange={(event) => onChange({ ...rule, enabled: event.target.checked })} />
        {label}
      </span>
      <span className="grid grid-cols-2 gap-2">
        <select className={fieldClass} value={rule.mode} onChange={(event) => onChange({ ...rule, mode: event.target.value as RiskMode })}>
          <option value="points">Points</option>
          <option value="premium_pct">% of premium</option>
          <option value="combined_pct">% combined</option>
        </select>
        <input type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={rule.value} onChange={(event) => onChange({ ...rule, value: Number(event.target.value) })} />
      </span>
    </label>
  );
}

function LegEditor({
  leg,
  onChange,
  onRemove,
  onMove,
}: {
  leg: BacktestLeg;
  onChange: (leg: BacktestLeg) => void;
  onRemove: () => void;
  onMove: (direction: number) => void;
}) {
  const mode = leg.strike.mode;
  return (
    <div className="grid gap-2 rounded-lg border border-border p-2 sm:grid-cols-6">
      <select aria-label="Action" className={fieldClass} value={leg.action} onChange={(event) => onChange({ ...leg, action: event.target.value as "BUY" | "SELL" })}>
        <option value="BUY">Buy</option>
        <option value="SELL">Sell</option>
      </select>
      <select aria-label="Option type" className={fieldClass} value={leg.optionType} onChange={(event) => onChange({ ...leg, optionType: event.target.value as OptionRight })}>
        <option value="CE">CE</option>
        <option value="PE">PE</option>
      </select>
      <select
        aria-label="Strike method"
        className={fieldClass}
        value={mode}
        onChange={(event) => {
          const next = event.target.value as StrikeMode;
          const strike =
            next === "offset"
              ? { mode: "offset" as const, offset: 0 }
              : next === "premium"
                ? { mode: "premium" as const, target: 100 }
                : { mode: "delta" as const, target: leg.optionType === "CE" ? 0.3 : -0.3 };
          onChange({ ...leg, strike });
        }}
      >
        <option value="offset">ATM offset</option>
        <option value="premium">Premium</option>
        <option value="delta">Delta</option>
      </select>
      <input
        aria-label={mode === "offset" ? "ATM offset" : mode === "premium" ? "Premium" : "Delta"}
        type="number"
        className={cn(fieldClass, NUMERIC_CLASS)}
        value={leg.strike.mode === "offset" ? leg.strike.offset : leg.strike.target}
        onChange={(event) => {
          const value = Number(event.target.value);
          if (leg.strike.mode === "offset") onChange({ ...leg, strike: { mode: "offset", offset: value } });
          if (leg.strike.mode === "premium") onChange({ ...leg, strike: { mode: "premium", target: value } });
          if (leg.strike.mode === "delta") onChange({ ...leg, strike: { mode: "delta", target: value } });
        }}
      />
      <input aria-label="Leg lots" type="number" className={cn(fieldClass, NUMERIC_CLASS)} value={leg.lots} onChange={(event) => onChange({ ...leg, lots: Number(event.target.value) })} />
      <div className="flex gap-1">
        <select aria-label="Leg expiry" className={fieldClass} value={leg.expiry} onChange={(event) => onChange({ ...leg, expiry: event.target.value as ExpirySlot })}>
          <option value="current">Current</option>
          <option value="next">Next</option>
          <option value="far">Far</option>
        </select>
        <button type="button" aria-label="Move leg up" className="rounded-md border px-2 text-xs" onClick={() => onMove(-1)}>↑</button>
        <button type="button" aria-label="Move leg down" className="rounded-md border px-2 text-xs" onClick={() => onMove(1)}>↓</button>
        <button type="button" aria-label="Remove leg" className="rounded-md border px-2 text-xs" onClick={onRemove}>×</button>
      </div>
    </div>
  );
}

function RunHistory({
  runs,
  compareIds,
  onOpen,
  onDuplicate,
  onCompare,
}: {
  runs: BacktestRun[];
  compareIds: string[];
  onOpen: (run: BacktestRun) => void;
  onDuplicate: (run: BacktestRun) => void;
  onCompare: (id: string) => void;
}) {
  if (runs.length === 0) {
    return <p className="text-sm text-muted-foreground">No backtests yet.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="text-left text-[10px] uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Compare</th>
            <th className="px-3 py-2">Strategy</th>
            <th className="px-3 py-2">When</th>
            <th className="px-3 py-2 text-right">Net P&L</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-t border-border">
              <td className="px-3 py-2">
                <input
                  type="checkbox"
                  aria-label={`Compare ${run.strategyName}`}
                  checked={compareIds.includes(run.id)}
                  onChange={() => onCompare(run.id)}
                />
              </td>
              <td className="px-3 py-2">
                <button type="button" className="text-left hover:underline" onClick={() => onOpen(run)}>
                  {run.strategyName}
                  <span className="block text-xs text-muted-foreground">
                    v{run.version} · {run.config.underlying}
                  </span>
                </button>
              </td>
              <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(run.finishedAt).toLocaleString("en-IN")}</td>
              <td className={cn("px-3 py-2 text-right", NUMERIC_CLASS, run.result.summary.netPnl < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")}>
                {inr(run.result.summary.netPnl)}
              </td>
              <td className="px-3 py-2 text-right">
                <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => onDuplicate(run)}>
                  <Copy className="size-3.5" />
                  Duplicate
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
