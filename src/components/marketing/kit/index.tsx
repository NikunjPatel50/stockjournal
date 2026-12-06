import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Max-width page gutter. */
export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)}>
      {children}
    </div>
  );
}

/** Vertical rhythm wrapper for a page section. */
export function Section({
  children,
  className,
  id,
  "aria-labelledby": ariaLabelledby,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledby}
      className={cn("py-16 sm:py-24", className)}
    >
      {children}
    </section>
  );
}

/** Small uppercase accent label above a heading. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">
      {children}
    </p>
  );
}

/** Surface card with 1px border and minimal shadow. */
export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/80 bg-card/60 p-6 shadow-sm",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Numeric callout. Green/red reserved for P&L/status tones. */
export function StatBadge({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "positive" | "negative";
}) {
  const valueClass =
    tone === "positive"
      ? "text-emerald-400"
      : tone === "negative"
        ? "text-rose-400"
        : "text-foreground";
  return (
    <div className="rounded-2xl border border-border/80 bg-card/60 p-6 text-center">
      <div
        className={cn(
          "text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl",
          valueClass
        )}
      >
        {value}
      </div>
      <div className="mt-2 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}
