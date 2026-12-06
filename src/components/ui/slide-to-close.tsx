"use client";

import { Check, LogOut } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const COMPLETE_AT = 0.82;
const SNAP_MS = 240;

export function SlideToClose({
  onComplete,
  disabled = false,
  label = "Slide to close",
  doneLabel = "Closing…",
  className,
}: {
  onComplete: () => void | Promise<void>;
  disabled?: boolean;
  label?: string;
  doneLabel?: string;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const startProgress = useRef(0);
  const travelPx = useRef(1);
  const draggingRef = useRef(false);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const setFill = (next: number) => {
    const clamped = Math.min(1, Math.max(0, next));
    progressRef.current = clamped;
    setProgress(clamped);
  };

  const finish = useCallback(async () => {
    setFill(1);
    setArmed(true);
    setBusy(true);
    try {
      await onComplete();
    } finally {
      window.setTimeout(() => {
        setBusy(false);
        setArmed(false);
        setFill(0);
      }, 720);
    }
  }, [onComplete]);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || busy) return;
    const track = trackRef.current;
    travelPx.current = Math.max(1, (track?.clientWidth ?? 40) - 40);
    draggingRef.current = true;
    setDragging(true);
    startX.current = event.clientX;
    startProgress.current = progressRef.current;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    setFill(
      startProgress.current + (event.clientX - startX.current) / travelPx.current
    );
  };

  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    if (progressRef.current >= COMPLETE_AT) {
      void finish();
      return;
    }
    setFill(0);
  };

  const locked = armed || busy;
  const fill = locked ? 1 : progress;

  return (
    <div
      ref={trackRef}
      className={cn(
        "relative h-9 w-full select-none overflow-hidden rounded-lg border border-emerald-500/30 bg-muted/40",
        (disabled || busy) && "opacity-70",
        className
      )}
    >
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/25"
        style={{
          width: `calc(36px + ${fill} * (100% - 36px))`,
          transition: dragging
            ? "none"
            : `width ${SNAP_MS}ms cubic-bezier(0.22,1,0.36,1)`,
        }}
      />
      <p
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center pl-7 text-[11px] font-medium tracking-wide text-emerald-700 transition-opacity duration-200 dark:text-emerald-400",
          fill > 0.35 || locked ? "opacity-0" : "opacity-100"
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center pr-2 text-[11px] font-medium tracking-wide text-emerald-700 transition-opacity duration-200 dark:text-emerald-400",
          locked ? "opacity-100" : "opacity-0"
        )}
      >
        {doneLabel}
      </p>
      <button
        type="button"
        aria-label={label}
        disabled={disabled || busy}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute top-0.5 z-10 grid size-8 place-items-center rounded-md bg-emerald-600 text-white shadow-[0_4px_12px_-2px_rgba(16,185,129,0.7)] touch-none"
        style={{
          left: `calc(2px + ${fill} * (100% - 36px))`,
          transform: `scale(${locked ? 0.94 : 1 + fill * 0.08})`,
          transition: dragging
            ? "none"
            : `left ${SNAP_MS}ms cubic-bezier(0.22,1,0.36,1), transform ${SNAP_MS}ms cubic-bezier(0.22,1,0.36,1)`,
        }}
      >
        {locked ? (
          <Check className="size-3.5" strokeWidth={2.6} />
        ) : (
          <LogOut className="size-3.5" />
        )}
      </button>
    </div>
  );
}
