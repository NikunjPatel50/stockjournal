import type { ReactNode } from "react";
import { APP_CARD_SURFACE_CLASS } from "@/lib/app-shell";
import { cn } from "@/lib/utils";

type DataPanelProps = {
  title: string;
  subtitle?: string;
  /** Right-aligned sample size or period context, e.g. "24 trades". */
  meta?: ReactNode;
  /** Replaces the meta slot with interactive controls. */
  action?: ReactNode;
  /** Extra classes for the action slot. Use when the control is wider than the default meta chip. */
  actionClassName?: string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Removes body padding so tables can bleed to the panel edge. */
  flush?: boolean;
};

/** Shared surface for analytics and admin read-outs. */
export function DataPanel({
  title,
  subtitle,
  meta,
  action,
  actionClassName,
  footer,
  children,
  className,
  bodyClassName,
  flush = false,
}: DataPanelProps) {
  return (
    <section
      className={cn("flex min-w-0 flex-col", APP_CARD_SURFACE_CLASS, className)}
    >
      <header className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ?? (meta ? <PanelMeta>{meta}</PanelMeta> : null) ? (
          <div className={cn("w-full min-w-0 sm:w-auto sm:max-w-[18rem]", actionClassName)}>
            {action ?? (meta ? <PanelMeta>{meta}</PanelMeta> : null)}
          </div>
        ) : null}
      </header>

      <div className={cn("min-w-0 flex-1", !flush && "p-4 sm:p-5", bodyClassName)}>
        {children}
      </div>

      {footer ? (
        <footer className="border-t border-border bg-muted/20 px-4 py-2.5 text-[11px] leading-relaxed text-muted-foreground sm:px-5">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}

export function PanelMeta({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block max-w-full whitespace-normal break-words rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-[10px] font-medium uppercase leading-relaxed tracking-[0.08em] text-muted-foreground">
      {children}
    </span>
  );
}

type PanelEmptyProps = {
  /** What is missing, e.g. "No closed trades in this period". */
  title: string;
  /** What the reader can do to populate the panel. */
  hint?: string;
  className?: string;
};

/** Consistent "not enough data" state used across every panel. */
export function PanelEmpty({ title, hint, className }: PanelEmptyProps) {
  return (
    <div
      className={cn(
        "flex min-h-[8rem] flex-col items-center justify-center rounded-lg border border-dashed border-border/70 bg-muted/15 px-4 py-8 text-center",
        className
      )}
    >
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint ? (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
