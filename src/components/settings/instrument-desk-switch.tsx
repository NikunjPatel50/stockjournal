"use client";

import { LineChart, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export type DeskInstrument = "stocks" | "options";

export function InstrumentDeskSwitch({
  value,
  onChange,
  className,
}: {
  value: DeskInstrument;
  onChange: (next: DeskInstrument) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-lg border border-border bg-muted/40 p-0.5",
        className
      )}
      role="tablist"
      aria-label="Desk"
    >
      <button
        type="button"
        role="tab"
        aria-selected={value === "stocks"}
        onClick={() => onChange("stocks")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
          value === "stocks"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <LineChart className="size-3.5" aria-hidden />
        Stocks
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={value === "options"}
        onClick={() => onChange("options")}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
          value === "options"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Layers className="size-3.5" aria-hidden />
        Options
      </button>
    </div>
  );
}
