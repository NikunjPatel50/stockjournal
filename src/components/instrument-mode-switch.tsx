"use client";

import { CandlestickChart, Layers } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type MouseEvent } from "react";
import Link from "next/link";
import { useIsAdmin } from "@/components/admin/admin-access-provider";
import { useInstrumentMode } from "@/components/instrument-mode-provider";
import type { InstrumentMode } from "@/lib/instrument-mode";
import { cn } from "@/lib/utils";

/** Matches the slide duration below. The header remounts on navigation, so the slide must finish first. */
const SLIDE_MS = 280;

const MODES: {
  value: InstrumentMode;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  fill: string;
}[] = [
  {
    value: "stocks",
    label: "Stocks",
    Icon: CandlestickChart,
    fill: "bg-emerald-600 shadow-[0_4px_14px_-4px_rgba(16,185,129,0.7)]",
  },
  {
    value: "options",
    label: "Options",
    Icon: Layers,
    fill: "bg-violet-600 shadow-[0_4px_14px_-4px_rgba(139,92,246,0.75)]",
  },
];

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function InstrumentModeSwitch({ compact = false }: { compact?: boolean }) {
  const { mode, pathFor, prefetchMode, selectMode } = useInstrumentMode();
  const isAdmin = useIsAdmin();
  const [pending, setPending] = useState<{ from: InstrumentMode; to: InstrumentMode } | null>(
    null
  );
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    },
    []
  );

  if (!isAdmin) return null;

  const shown = pending && pending.from === mode ? pending.to : mode;

  const onSelect = (event: MouseEvent<HTMLAnchorElement>, next: InstrumentMode) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (next === shown) return;
    prefetchMode(next);
    setPending({ from: mode, to: next });
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        timer.current = null;
        selectMode(next);
      },
      prefersReducedMotion() ? 0 : SLIDE_MS
    );
  };

  return (
    <div
      role="tablist"
      aria-label="Instrument"
      className={cn(
        "relative inline-grid shrink-0 grid-cols-2 items-center rounded-full border-2 border-foreground/35 bg-card p-0.5 shadow-none",
        compact ? "h-9" : "h-10"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-0.125rem)] transition-transform duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform motion-reduce:transition-none",
          shown === "options" && "translate-x-full"
        )}
      >
        {MODES.map(({ value, fill }) => (
          <span
            key={value}
            className={cn(
              "absolute inset-0 rounded-full transition-opacity duration-[280ms] ease-out motion-reduce:transition-none",
              "before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-white/40 before:content-['']",
              fill,
              shown === value ? "opacity-100" : "opacity-0"
            )}
          />
        ))}
      </span>
      {MODES.map(({ value, label, Icon }) => {
        const active = shown === value;
        return (
          <Link
            key={value}
            href={pathFor(value)}
            scroll={false}
            role="tab"
            aria-selected={active}
            onClick={(event) => onSelect(event, value)}
            onPointerEnter={() => prefetchMode(value)}
            onFocus={() => prefetchMode(value)}
            className={cn(
              "relative z-10 inline-flex h-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold tracking-tight outline-none transition-colors duration-[280ms] ease-out focus-visible:ring-2 focus-visible:ring-ring/60",
              compact ? "px-3.5 text-sm" : "px-5 text-[15px]",
              active ? "text-white" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon
              className={cn(
                compact ? "size-3.5" : "size-4",
                "transition-opacity duration-[280ms]",
                active ? "opacity-100" : "opacity-60"
              )}
            />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
