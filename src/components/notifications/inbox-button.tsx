"use client";

import { format } from "date-fns";
import { Bell, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { USER_STORAGE_BOUND_EVENT } from "@/lib/trades-storage";
import { getActiveStorageUserId } from "@/lib/user-storage";
import { weeklyCheckInId, weeklyCheckInMonday } from "@/lib/weekly-checkin";
import { cn } from "@/lib/utils";

const SEEN_KEY = "stockjournal-weekly-checkin-seen";
const FEEDBACK_REPLY_USER_ID = "c36a5123-6be2-48e3-b43a-c2466e6a5ffe";
const FEEDBACK_REPLY_SEEN_KEY = "stockjournal-feedback-reply-seen";

const seenListeners = new Set<() => void>();

function subscribeSeen(listener: () => void) {
  seenListeners.add(listener);
  window.addEventListener("storage", listener);
  window.addEventListener(USER_STORAGE_BOUND_EVENT, listener);
  return () => {
    seenListeners.delete(listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener(USER_STORAGE_BOUND_EVENT, listener);
  };
}

function currentId() {
  return weeklyCheckInId();
}

function isFeedbackReplyUser() {
  return getActiveStorageUserId() === FEEDBACK_REPLY_USER_ID;
}

function readUnread() {
  try {
    if (isFeedbackReplyUser()) {
      return window.localStorage.getItem(FEEDBACK_REPLY_SEEN_KEY) !== "1";
    }
    return window.localStorage.getItem(SEEN_KEY) !== currentId();
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    if (isFeedbackReplyUser()) {
      window.localStorage.setItem(FEEDBACK_REPLY_SEEN_KEY, "1");
    } else {
      window.localStorage.setItem(SEEN_KEY, currentId());
    }
  } catch {}
  seenListeners.forEach((listener) => listener());
}

export function InboxButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const unread = useSyncExternalStore(subscribeSeen, readUnread, () => false);
  const feedbackReply = useSyncExternalStore(
    subscribeSeen,
    isFeedbackReplyUser,
    () => false
  );
  const monday = weeklyCheckInMonday();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) markSeen();
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label="Notifications"
            title="Notifications"
            className={cn(
              "relative inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              className
            )}
          />
        }
      >
        <Bell className="size-4" />
        {unread ? (
          <span className="absolute -top-0.5 -right-0.5 flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/70" />
            <span className="relative inline-flex size-2.5 rounded-full border border-background bg-emerald-500" />
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-1.5rem))] gap-0 p-0"
      >
        <PopoverHeader className="border-b border-border px-4 py-3">
          <PopoverTitle className="text-sm font-semibold">Notifications</PopoverTitle>
          {feedbackReply ? null : (
            <PopoverDescription className="text-xs">
              A short check-in every Monday morning
            </PopoverDescription>
          )}
        </PopoverHeader>
        <div className="p-3">
          {feedbackReply ? (
            <article className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-sm leading-relaxed text-foreground">
                Your requested changes have been addressed.
              </p>
            </article>
          ) : (
          <article className="rounded-xl border border-border bg-muted/30 p-3.5">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Weekly
              </span>
              <time className="text-[11px] tabular-nums text-muted-foreground">
                {format(monday, "d MMM yyyy")}
              </time>
            </div>
            <h3 className="mt-2 text-sm font-semibold tracking-tight text-foreground">
              How is the journal treating you?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              If anything feels off, a broken screen, a wrong calculation, or
              something you wish the app did, please tell us. Use the Feedback
              tab below. We read every note and will make the change as soon
              as we can.
            </p>
            <Link
              href="/feedback"
              onClick={() => setOpen(false)}
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-xs font-semibold text-white shadow-[0_4px_12px_-4px_rgba(16,185,129,0.7)] hover:bg-emerald-500"
            >
              <MessageSquare className="size-3.5" />
              Open Feedback
            </Link>
          </article>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
