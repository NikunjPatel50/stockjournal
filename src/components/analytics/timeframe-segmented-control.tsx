"use client";

import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DASHBOARD_TIMEFRAME_OPTIONS,
  type AnalyticsTimeframe,
} from "@/lib/analytics";
import { cn } from "@/lib/utils";

export function TimeframeSegmentedControl({
  value,
  onChange,
  className,
  trailing,
  compact = false,
}: {
  value: AnalyticsTimeframe;
  onChange: (value: AnalyticsTimeframe) => void;
  className?: string;
  /** Shown after presets (e.g. custom date range picker). */
  trailing?: ReactNode;
  compact?: boolean;
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") {
          onChange(next as AnalyticsTimeframe);
        }
      }}
      className={cn("w-full min-w-0 sm:w-auto", className)}
    >
      <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-max sm:flex-nowrap sm:gap-2">
        <TabsList
          variant="pill"
          className={cn(
            "h-auto w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto",
            "sm:w-max sm:flex-nowrap",
            compact && "h-8 p-0.5 group-data-horizontal/tabs:h-8"
          )}
        >
          {DASHBOARD_TIMEFRAME_OPTIONS.map((tf) => (
            <TabsTrigger
              key={tf.value}
              value={tf.value}
              className={cn(
                "after:hidden",
                compact ? "h-6 px-2.5 text-[10px]" : "px-3"
              )}
            >
              <span className="whitespace-nowrap">{tf.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {trailing ? (
          <div className="flex shrink-0 items-center">{trailing}</div>
        ) : null}
      </div>
    </Tabs>
  );
}
