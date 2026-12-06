import {
  CalendarIcon,
  CandlestickChart,
  CheckCircle2,
  Copy,
  Layers,
  LineChart,
  LogOut,
  Pencil,
  Split,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";
import type { ChangelogShotId } from "@/lib/changelog";
import { cn } from "@/lib/utils";

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-lg border border-border/70 bg-background shadow-sm">
      <div className="flex items-center gap-1.5 border-b border-border/60 bg-muted/40 px-2.5 py-1.5">
        <span className="size-2 rounded-full bg-rose-500/60" />
        <span className="size-2 rounded-full bg-amber-500/60" />
        <span className="size-2 rounded-full bg-emerald-500/60" />
        <span className="ml-2 truncate text-[10px] text-muted-foreground">{label}</span>
      </div>
      <div className="p-3">{children}</div>
    </figure>
  );
}

function Highlight({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex rounded-md ring-2 ring-emerald-500 ring-offset-2 ring-offset-background",
        className
      )}
    >
      <span className="absolute -inset-1 animate-pulse rounded-lg bg-emerald-500/15" />
      <span className="relative">{children}</span>
    </span>
  );
}

function IconBtn({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-md text-muted-foreground",
        className
      )}
    >
      {children}
    </span>
  );
}

function Cell({ label, value, tone }: { label: string; value: string; tone?: "up" }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "truncate font-mono text-[11px] tabular-nums text-foreground",
          tone === "up" && "text-emerald-500"
        )}
      >
        {value}
      </p>
    </div>
  );
}

function StockRowExit() {
  return (
    <Frame label="Journal · Active Trade Log">
      <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-3">
        <Cell label="Symbol" value="LT" />
        <Cell label="Market" value="₹3,680.00" />
        <Cell label="Net P&L" value="+₹17.30" tone="up" />
        <div>
          <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            Actions
          </p>
          <div className="inline-flex items-center rounded-md border border-border/60 p-0.5">
            <Highlight>
              <IconBtn className="text-emerald-500">
                <LogOut className="size-3.5" />
              </IconBtn>
            </Highlight>
            <IconBtn><Split className="size-3.5" /></IconBtn>
            <IconBtn><LineChart className="size-3.5" /></IconBtn>
            <IconBtn><Pencil className="size-3.5" /></IconBtn>
            <IconBtn><Copy className="size-3.5" /></IconBtn>
            <IconBtn className="text-destructive"><Trash2 className="size-3.5" /></IconBtn>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function OptionsRowExit() {
  return (
    <Frame label="Options · Open Positions">
      <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-3">
        <Cell label="Underlying" value="TATAELXSI" />
        <Cell label="Strategy" value="Bull Put" />
        <Cell label="Profit" value="+₹712.50" tone="up" />
        <div className="inline-flex items-center gap-0.5">
          <Highlight>
            <IconBtn className="text-emerald-500">
              <LogOut className="size-3.5" />
            </IconBtn>
          </Highlight>
          <IconBtn><LineChart className="size-3.5" /></IconBtn>
          <IconBtn><Pencil className="size-3.5" /></IconBtn>
          <IconBtn><Trash2 className="size-3.5" /></IconBtn>
        </div>
      </div>
    </Frame>
  );
}

function ExitToast() {
  return (
    <Frame label="Notification">
      <div className="flex items-center gap-2 rounded-md border border-border/70 bg-card px-3 py-2 shadow-sm">
        <CheckCircle2 className="size-4 text-emerald-500" />
        <span className="text-xs text-foreground">LT closed at ₹3,680.00</span>
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">
        The row moves to Closed Trades with the exit filled in.
      </p>
    </Frame>
  );
}

function DateBox({ label, placeholder, value }: { label: string; placeholder?: string; value?: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-medium text-foreground">{label}</p>
      <div className="flex h-7 items-center gap-1.5 rounded-md border border-border/70 bg-card px-2 text-[10px]">
        <CalendarIcon className="size-3 text-muted-foreground" />
        <span className={value ? "text-foreground" : "text-muted-foreground"}>
          {value ?? placeholder}
        </span>
      </div>
    </div>
  );
}

function CloseTradeButton() {
  return (
    <Highlight className="w-full">
      <span className="relative flex h-7 w-full items-center overflow-hidden rounded-full border border-emerald-500/30 bg-muted/40">
        <span className="absolute inset-y-0 left-0 w-7 rounded-full bg-emerald-500/20" />
        <span className="absolute left-0.5 top-0.5 grid size-6 place-items-center rounded-full bg-emerald-600 text-white">
          <LogOut className="size-3" />
        </span>
        <span className="w-full pl-7 text-center text-[10px] font-medium text-emerald-500">
          Slide to close
        </span>
      </span>
    </Highlight>
  );
}

function StockEditClose() {
  return (
    <Frame label="Edit trade · LT">
      <div className="grid grid-cols-2 gap-3">
        <DateBox label="Entry date" value="Oct 22, 2026 · 12:09 PM" />
        <div className="space-y-2">
          <DateBox label="Exit date" placeholder="Set when trade is closed" />
          <CloseTradeButton />
        </div>
      </div>
    </Frame>
  );
}

function OptionsEditClose() {
  return (
    <Frame label="Options blotter · Edit position">
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <div className="space-y-1">
          <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            Close premium
          </p>
          {["3550 PE", "3650 PE"].map((leg) => (
            <div key={leg} className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-muted-foreground">{leg}</span>
              <span className="h-6 w-16 rounded-md border border-dashed border-emerald-500/50 bg-emerald-500/5" />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <DateBox label="Closed" placeholder="Set when trade is closed" />
          <CloseTradeButton />
        </div>
      </div>
    </Frame>
  );
}

function InstrumentSwitchShot() {
  return (
    <Frame label="Header">
      <div className="flex justify-center py-1">
        <div className="relative inline-grid h-9 grid-cols-2 items-center rounded-xl border border-border/60 bg-muted/40 p-1">
          <span className="absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] overflow-hidden rounded-lg border border-border/80 bg-card shadow-sm">
            <span className="absolute inset-x-3 top-0 h-px bg-gradient-to-r from-emerald-500/0 via-emerald-500/70 to-emerald-500/0" />
          </span>
          <span className="relative z-10 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-foreground">
            <CandlestickChart className="size-3.5 text-emerald-500" />
            Stocks
          </span>
          <span className="relative z-10 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-muted-foreground">
            <Layers className="size-3.5 opacity-70" />
            Options
          </span>
        </div>
      </div>
    </Frame>
  );
}

const SHOTS: Record<ChangelogShotId, () => ReactNode> = {
  "stock-row-exit": StockRowExit,
  "options-row-exit": OptionsRowExit,
  "exit-toast": ExitToast,
  "stock-edit-close": StockEditClose,
  "options-edit-close": OptionsEditClose,
  "instrument-switch": InstrumentSwitchShot,
};

export function ChangelogShot({ id }: { id: ChangelogShotId }) {
  const Shot = SHOTS[id];
  return <Shot />;
}
