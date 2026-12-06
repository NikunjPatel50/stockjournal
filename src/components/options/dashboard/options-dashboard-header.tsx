"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { TimeframeSegmentedControl } from "@/components/analytics/timeframe-segmented-control";
import { AppPageHeader } from "@/components/app-page-header";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  type AnalyticsFilters,
  type AnalyticsTimeframe,
} from "@/lib/analytics";
import { useIsMobile } from "@/hooks/use-media-query";

export function OptionsDashboardHeader({
  filters,
  onFiltersChange,
}: {
  filters: AnalyticsFilters;
  onFiltersChange: (filters: AnalyticsFilters) => void;
}) {
  const [dateOpen, setDateOpen] = useState(false);
  const isMobile = useIsMobile();
  const patch = (partial: Partial<AnalyticsFilters>) =>
    onFiltersChange({ ...filters, ...partial });

  const isCustom = filters.timeframe === "custom";
  const customRangeLabel =
    filters.customFrom || filters.customTo
      ? `${filters.customFrom ? format(filters.customFrom, "MMM d, yyyy") : "Start"} – ${
          filters.customTo ? format(filters.customTo, "MMM d, yyyy") : "End"
        }`
      : "Select dates";

  const datePicker = isCustom ? (
    <Popover open={dateOpen} onOpenChange={setDateOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 rounded-md border-border/70 bg-background/80 px-2.5 text-xs font-medium shadow-none"
          />
        }
      >
        <CalendarIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="max-w-[12rem] truncate sm:max-w-none">
          {customRangeLabel}
        </span>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto max-w-[calc(100vw-2rem)] p-0"
        align={isMobile ? "center" : "start"}
      >
        <Calendar
          mode="range"
          numberOfMonths={isMobile ? 1 : 2}
          selected={{
            from: filters.customFrom,
            to: filters.customTo,
          }}
          onSelect={(range) =>
            patch({
              customFrom: range?.from,
              customTo: range?.to,
            })
          }
        />
      </PopoverContent>
    </Popover>
  ) : null;

  return (
    <div className="space-y-3">
      <AppPageHeader eyebrow="Options Desk" title="Dashboard" />
      <TimeframeSegmentedControl
        value={filters.timeframe}
        onChange={(timeframe: AnalyticsTimeframe) => patch({ timeframe })}
        trailing={datePicker}
        compact={isMobile}
      />
      <p className="text-[11px] leading-snug text-muted-foreground">
        Performance stats and realized P&amp;L use the period above. Open risk,
        Greeks, and expiry views always reflect your current book.
      </p>
    </div>
  );
}
