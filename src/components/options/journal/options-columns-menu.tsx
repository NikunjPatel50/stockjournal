"use client";

import { ChevronDown, ChevronUp, Columns3, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  defaultOptionsColumnPrefs,
  moveOptionsColumn,
  OPTIONS_REORDERABLE_COLUMNS,
  sanitizeOptionsColumnOrder,
  type OptionsColumnPrefs,
} from "@/lib/options-column-prefs";

export function OptionsColumnsMenu({
  prefs,
  onChange,
}: {
  prefs: OptionsColumnPrefs;
  onChange: (prefs: OptionsColumnPrefs) => void;
}) {
  const ordered = sanitizeOptionsColumnOrder(prefs.order).filter((id) => id !== "actions");

  function applyChange(next: OptionsColumnPrefs) {
    onChange({
      ...next,
      order: sanitizeOptionsColumnOrder(next.order),
    });
  }

  function setVisibility(columnId: string, visible: boolean) {
    applyChange({
      ...prefs,
      visibility: { ...prefs.visibility, [columnId]: visible },
    });
  }

  function move(columnId: string, direction: "up" | "down") {
    applyChange({
      ...prefs,
      order: moveOptionsColumn(prefs.order, columnId, direction),
    });
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5"
          />
        }
      >
        <Columns3 className="size-3.5" />
        Columns
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="end">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <p className="text-sm font-medium">Column order</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs text-muted-foreground"
            onClick={() => applyChange(defaultOptionsColumnPrefs())}
          >
            <RotateCcw className="size-3" />
            Reset
          </Button>
        </div>
        <ul className="max-h-[min(60vh,360px)] overflow-y-auto p-2">
          {ordered.map((columnId, index) => {
            const meta = OPTIONS_REORDERABLE_COLUMNS.find((column) => column.id === columnId);
            if (!meta) return null;
            const visible = prefs.visibility[columnId] !== false;
            return (
              <li
                key={columnId}
                className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-muted/50"
              >
                <Checkbox
                  checked={visible}
                  onCheckedChange={(checked) => setVisibility(columnId, !!checked)}
                  aria-label={`Show ${meta.label}`}
                />
                <span className="min-w-0 flex-1 truncate text-sm">{meta.label}</span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-7"
                    disabled={index === 0}
                    aria-label={`Move ${meta.label} earlier`}
                    onClick={() => move(columnId, "up")}
                  >
                    <ChevronUp className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-7"
                    disabled={index === ordered.length - 1}
                    aria-label={`Move ${meta.label} later`}
                    onClick={() => move(columnId, "down")}
                  >
                    <ChevronDown className="size-3.5" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          Arrows change the column order. Actions stays on the right.
        </p>
      </PopoverContent>
    </Popover>
  );
}
