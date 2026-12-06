"use client";

import { format, parseISO } from "date-fns";
import { Megaphone, Sparkles } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { ChangelogShot } from "@/components/changelog/changelog-shots";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CHANGELOG, LATEST_CHANGELOG_ID, type ChangelogEntry } from "@/lib/changelog";
import { cn } from "@/lib/utils";

const SEEN_KEY = "stockjournal-changelog-seen";

const TAG_CLASS: Record<ChangelogEntry["tag"], string> = {
  New: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  Improved: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  Fixed: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
};

const seenListeners = new Set<() => void>();

function subscribeSeen(listener: () => void) {
  seenListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    seenListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readUnread() {
  try {
    return window.localStorage.getItem(SEEN_KEY) !== LATEST_CHANGELOG_ID;
  } catch {
    return false;
  }
}

export function ChangelogButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const unread = useSyncExternalStore(subscribeSeen, readUnread, () => false);

  const openChangelog = () => {
    setOpen(true);
    try {
      window.localStorage.setItem(SEEN_KEY, LATEST_CHANGELOG_ID);
    } catch {}
    seenListeners.forEach((listener) => listener());
  };

  return (
    <>
      <button
        type="button"
        aria-label="What's new"
        title="What's new"
        onClick={openChangelog}
        className={cn(
          "relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          className
        )}
      >
        <Megaphone className="size-4" />
        {unread ? (
          <span className="absolute -top-0.5 -right-0.5 flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/70" />
            <span className="relative inline-flex size-2.5 rounded-full border border-background bg-emerald-500" />
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="w-full gap-0 overflow-hidden p-0 sm:max-w-lg"
        >
          <SheetHeader className="relative overflow-hidden border-b border-border px-5 py-5 pr-14">
            <span
              aria-hidden
              className="pointer-events-none absolute -top-10 -left-8 size-32 rounded-full bg-emerald-500/15 blur-2xl"
            />
            <div className="relative flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-500">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <SheetTitle className="text-lg font-semibold tracking-tight">
                  What&apos;s new
                </SheetTitle>
                <SheetDescription className="mt-0.5 text-xs leading-relaxed">
                  {CHANGELOG.length} updates · newest first
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <ul className="space-y-3">
              {CHANGELOG.map((entry, index) => (
                <li key={entry.id}>
                  <article
                    className={cn(
                      "rounded-2xl border bg-card p-4",
                      index === 0
                        ? "border-emerald-500/30 shadow-[0_0_0_1px_rgba(16,185,129,0.08)]"
                        : "border-border/80"
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {index === 0 ? (
                        <span className="rounded-full bg-emerald-500 px-1.5 py-px text-[10px] font-semibold text-white">
                          Latest
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-px text-[10px] font-medium",
                          TAG_CLASS[entry.tag]
                        )}
                      >
                        {entry.tag}
                      </span>
                      <time className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                        {format(parseISO(entry.date), "d MMM yyyy")}
                      </time>
                    </div>
                    <h3 className="mt-2.5 text-[15px] font-semibold tracking-tight text-foreground">
                      {entry.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {entry.summary}
                    </p>

                    {entry.steps.length ? (
                      <ol className="mt-3 space-y-3 rounded-xl bg-muted/40 p-3">
                        {entry.steps.map((step, stepIndex) => (
                          <li key={step.title} className="space-y-2">
                            <div className="flex gap-2.5">
                              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-background text-[10px] font-semibold text-foreground ring-1 ring-border">
                                {stepIndex + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-foreground">
                                  {step.title}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                                  {step.body}
                                </p>
                              </div>
                            </div>
                            {step.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={step.image}
                                alt={step.title}
                                width={1600}
                                height={900}
                                className="h-auto w-full rounded-lg border border-border/70"
                                loading="lazy"
                              />
                            ) : step.shot ? (
                              <ChangelogShot id={step.shot} />
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </article>
                </li>
              ))}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
