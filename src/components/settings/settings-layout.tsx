"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SettingsPanel({ children, className }: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)}>
      {children}
    </div>
  );
}

export function SettingsPanelHero({
  initials,
  title,
  subtitle,
}: {
  initials: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl bg-[#27594e] px-5 py-6 text-white sm:px-7 dark:bg-[#193f36]">
      <h2 className="mb-4 text-sm font-medium text-emerald-50">Profile &amp; account</h2>
      <div className="flex items-center gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-white/15 text-lg font-semibold ring-1 ring-white/25">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-2xl font-semibold tracking-tight">
            {title || "Your name"}
          </p>
          {subtitle && <p className="mt-1 truncate text-sm text-emerald-50">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

export function SettingsSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-6", className)}>
      <div className="mb-4 max-w-xl">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function SettingsPanelFooter({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="col-span-full flex flex-wrap items-center justify-between gap-3 border-t border-border px-1 py-4">
      {hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : (
        <span />
      )}
      <div className="flex shrink-0 justify-end gap-2">{children}</div>
    </div>
  );
}
