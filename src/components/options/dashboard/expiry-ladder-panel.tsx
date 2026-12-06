"use client";

import { format, parseISO } from "date-fns";
import { CalendarClock } from "lucide-react";
import { PanelEmpty } from "@/components/data-panel";
import { useOptionsDeskSettings } from "@/hooks/use-desk-settings";
import type { ExpiryBucket } from "@/lib/options-desk";
import type { CurrencyCode } from "@/lib/settings";
import { cn, NUMERIC_CLASS, NUMERIC_DISPLAY_CLASS } from "@/lib/utils";

function money(value: number, currency: CurrencyCode, signed = false) {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const abs = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Math.abs(Math.round(value)));
  if (!signed) return value < 0 ? `−${abs}` : abs;
  if (Math.round(value) === 0) return abs;
  return `${value > 0 ? "+" : "−"}${abs}`;
}

function tone(value: number) {
  if (Math.round(value) > 0) return "text-emerald-600 dark:text-emerald-400";
  if (Math.round(value) < 0) return "text-rose-600 dark:text-rose-400";
  return "text-foreground";
}

function dteTone(dte: number, urgentWithin: number) {
  if (dte < 0) return "border-border bg-muted text-muted-foreground";
  if (urgentWithin > 0 && dte <= urgentWithin) {
    return "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  }
  if (dte <= 7) {
    return "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200";
  }
  return "border-border bg-card text-foreground";
}

export function ExpiryLadderPanel({
  ladder,
  currency,
}: {
  ladder: ExpiryBucket[];
  currency: CurrencyCode;
}) {
  const { highlightDteDays } = useOptionsDeskSettings();

  if (ladder.length === 0) {
    return (
      <PanelEmpty
        title="No open expiries"
        hint="Add expiry dates to your legs to build the ladder."
        className="px-4 py-8"
      />
    );
  }

  const totalRisk = ladder.reduce((s, b) => s + b.capitalAtRisk, 0);
  const totalTheta = ladder.reduce((s, b) => s + b.theta, 0);
  const totalPnl = ladder.reduce((s, b) => s + b.pnl, 0);
  const maxRisk = Math.max(1, ...ladder.map((b) => b.capitalAtRisk));

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-3 divide-x divide-border border-b border-border bg-muted/15">
        <div className="px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Capital at risk
          </p>
          <p
            className={cn(
              "mt-1 text-base font-semibold tracking-tight",
              NUMERIC_DISPLAY_CLASS
            )}
          >
            {money(totalRisk, currency)}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Θ / day (open)
          </p>
          <p
            className={cn(
              "mt-1 text-base font-semibold tracking-tight",
              NUMERIC_DISPLAY_CLASS,
              tone(totalTheta)
            )}
          >
            {money(totalTheta, currency, true)}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Open P&amp;L
          </p>
          <p
            className={cn(
              "mt-1 text-base font-semibold tracking-tight",
              NUMERIC_DISPLAY_CLASS,
              tone(totalPnl)
            )}
          >
            {money(totalPnl, currency, true)}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-border/70">
        {ladder.map((bucket, index) => {
          const riskShare =
            totalRisk > 0 ? (bucket.capitalAtRisk / totalRisk) * 100 : 0;
          const underlyings = [
            ...new Set(bucket.positions.map((p) => p.position.underlying)),
          ];
          const isLast = index === ladder.length - 1;

          return (
            <li key={bucket.expiry} className="relative px-4 py-4 sm:px-5">
              {!isLast ? (
                <span
                  aria-hidden
                  className="absolute top-[3.25rem] bottom-0 left-[2.05rem] w-px bg-border sm:left-[2.35rem]"
                />
              ) : null}
              <div className="flex gap-3 sm:gap-4">
                <div className="relative z-[1] flex shrink-0 flex-col items-center">
                  <span
                    className={cn(
                      "flex size-11 flex-col items-center justify-center rounded-xl border text-center ring-1 ring-inset ring-border/40",
                      dteTone(bucket.dte, highlightDteDays)
                    )}
                  >
                    <span
                      className={cn(
                        "text-sm font-bold leading-none",
                        NUMERIC_CLASS
                      )}
                    >
                      {bucket.dte < 0 ? "—" : bucket.dte}
                    </span>
                    <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide opacity-80">
                      {bucket.dte < 0 ? "Exp" : "dte"}
                    </span>
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <CalendarClock className="size-3.5 shrink-0 text-muted-foreground" />
                        <p className="text-sm font-semibold tracking-tight text-foreground">
                          {format(parseISO(bucket.expiry), "EEEE, d MMM yyyy")}
                        </p>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {underlyings.map((symbol) => (
                          <span
                            key={symbol}
                            className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground"
                          >
                            {symbol}
                          </span>
                        ))}
                        <span className="rounded-md px-2 py-0.5 text-[11px] text-muted-foreground">
                          {bucket.positions.length} structure
                          {bucket.positions.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-4 text-right">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          Θ / day
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 text-sm font-semibold",
                            NUMERIC_CLASS,
                            tone(bucket.theta)
                          )}
                        >
                          {money(bucket.theta, currency, true)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          P&amp;L
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 text-sm font-semibold",
                            NUMERIC_CLASS,
                            tone(bucket.pnl)
                          )}
                        >
                          {money(bucket.pnl, currency, true)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="text-muted-foreground">
                        {riskShare.toFixed(0)}% of open risk
                      </span>
                      <span className={cn("font-medium text-foreground", NUMERIC_CLASS)}>
                        {money(bucket.capitalAtRisk, currency)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary/55"
                        style={{
                          width: `${Math.max(4, (bucket.capitalAtRisk / maxRisk) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
