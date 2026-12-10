"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  pillIndicatorClass,
  pillIndicatorDangerClass,
  pillSpringTransition,
} from "@/lib/pill-motion";
import { cn } from "@/lib/utils";

/** Outer rail for pill segmented controls (matches P/L section tabs). */
export const pillRailClass =
  "rounded-full border-2 border-foreground/35 bg-card shadow-none";

/** Track for a segmented control, matching pill tabs. */
export const pillTrackClass = cn(
  "relative inline-flex h-auto max-w-full flex-wrap items-center gap-0.5 p-1",
  pillRailClass
);

/** Bordered rail for plain pill segments (e.g. P/L desk / period). */
export const pillTrackPlainClass = cn(
  "relative inline-flex h-9 max-w-full flex-wrap items-center gap-0.5 p-0.5",
  pillRailClass
);

/** @deprecated Prefer `PillSegment` for the sliding pill animation. */
export function pillItemClass(active: boolean, className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors",
    active
      ? "bg-emerald-600 text-white shadow-[0_1px_6px_rgba(16,185,129,0.45)]"
      : "text-muted-foreground hover:text-foreground",
    className
  );
}

type PillTone = "brand" | "danger";

export type PillSegmentOption<T extends string> = {
  value: T;
  label: ReactNode;
  activeTone?: PillTone;
};

function indicatorClass(tone: PillTone) {
  return tone === "danger" ? pillIndicatorDangerClass : pillIndicatorClass;
}

export function PillSegment<T extends string>({
  value,
  onValueChange,
  options,
  layoutId,
  className,
  "aria-label": ariaLabel,
  itemClassName,
  compact,
  variant = "track",
}: {
  value: T;
  onValueChange: (next: T) => void;
  options: PillSegmentOption<T>[];
  layoutId?: string;
  className?: string;
  "aria-label"?: string;
  itemClassName?: string;
  compact?: boolean;
  /** `track` = bordered muted pill rail; `plain` = no outer background. */
  variant?: "track" | "plain";
}) {
  const reduceMotion = useReducedMotion();
  const autoId = useId();
  const motionId = layoutId ?? `pill-segment-${autoId}`;
  const plain = variant === "plain";
  return (
    <div
      className={cn(plain ? pillTrackPlainClass : pillTrackClass, className)}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const active = value === option.value;
        const tone = option.activeTone ?? "brand";
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onValueChange(option.value)}
            aria-pressed={active}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-0 bg-transparent",
              plain ? "h-7 px-3 text-[13px] font-semibold" : compact ? "h-7 px-2.5 text-[10px] font-medium" : "h-7 px-3 text-xs font-medium",
              active ? "text-white" : plain ? "text-foreground/70 hover:text-foreground" : "text-muted-foreground hover:text-foreground",
              itemClassName
            )}
          >
            {active ? (
              <motion.span
                layoutId={motionId}
                className={indicatorClass(tone)}
                transition={pillSpringTransition(!!reduceMotion)}
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}