"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight, CheckCircle2, Loader2 } from "lucide-react";
import { submitFeatureRequestAction } from "@/app/actions/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_MAX_CHARS } from "@/lib/feedback";
import { cn, NUMERIC_CLASS } from "@/lib/utils";

type FeedbackFeaturePanelProps = {
  defaultEmail: string;
  defaultName?: string;
  className?: string;
};

export function FeedbackFeaturePanel({
  defaultEmail,
  defaultName = "",
  className,
}: FeedbackFeaturePanelProps) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();
  const atLimit = message.length >= FEEDBACK_MAX_CHARS;

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (message.trim().length < 5) {
      setError("Please enter at least 5 characters.");
      return;
    }
    setError("");
    startTransition(async () => {
      try {
        const result = await submitFeatureRequestAction({
          message,
          email: defaultEmail,
          name: defaultName,
        });
        if (result.ok) {
          setMessage("");
          setSubmitted(true);
        } else {
          setError(result.error ?? "Please try again.");
        }
      } catch {
        setError("We couldn’t confirm delivery. Please check your connection and try again.");
      }
    });
  }

  if (submitted) {
    return (
      <div
        className={cn(
          "flex min-h-72 flex-col items-center justify-center px-6 py-10 text-center",
          className
        )}
      >
        <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle2
            className="size-8 text-emerald-600 dark:text-emerald-400"
            aria-hidden
          />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Feedback received
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Thank you for sharing your idea with the team.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-8 h-10"
          onClick={() => setSubmitted(false)}
        >
          Share another idea
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={cn("flex min-w-0 flex-col gap-5 p-5 sm:p-8", className)}>
      <div className="flex flex-col gap-2 lg:flex-1">
        <Label htmlFor="feature-request" className="text-lg font-semibold tracking-tight">
          Your feedback
        </Label>
        <Textarea
          id="feature-request"
          name="message"
          required
          value={message}
          maxLength={FEEDBACK_MAX_CHARS}
          aria-describedby="feedback-guidance"
          onChange={(e) => {
            setMessage(e.target.value);
            setError("");
          }}
          placeholder="Describe your idea or the workflow you’d like to improve…"
          className={cn(
            "field-sizing-fixed min-h-[10rem] w-full resize-y rounded-xl border-border bg-muted/20 px-4 py-4 text-base leading-relaxed shadow-none",
            "sm:min-h-[11rem] sm:text-sm",
            "md:min-h-[14rem] lg:flex-1"
          )}
          disabled={pending}
        />
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p id="feedback-guidance" className="text-xs text-muted-foreground">
            At least 5 characters.
          </p>
          <p
            className={cn(
              "text-xs text-muted-foreground",
              NUMERIC_CLASS,
              atLimit && "text-amber-600 dark:text-amber-500"
            )}
            aria-label="Character count"
          >
            {message.length.toLocaleString()} /{" "}
            {FEEDBACK_MAX_CHARS.toLocaleString()}
          </p>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Sending as</p>
          <p className="break-words text-sm font-medium">{defaultEmail || "Account email unavailable"}</p>
        </div>
        <Button
          type="submit"
          className="h-11 w-full shrink-0 bg-[#27594e] px-5 text-white hover:bg-[#204b41] sm:h-10 sm:w-auto"
          disabled={pending || !defaultEmail}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Sending…
            </>
          ) : (
            <>Send feedback <ArrowUpRight className="size-4" aria-hidden /></>
          )}
        </Button>
      </div>
    </form>
  );
}
