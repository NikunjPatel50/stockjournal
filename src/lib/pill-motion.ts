import type { Transition } from "framer-motion";

export const pillIndicatorClass =
  "absolute inset-0 rounded-full bg-emerald-600 shadow-[0_1px_6px_rgba(16,185,129,0.45)]";

export const pillIndicatorDangerClass =
  "absolute inset-0 rounded-full bg-rose-600 shadow-[0_1px_6px_rgba(244,63,94,0.45)]";

export function pillSpringTransition(reduceMotion: boolean): Transition {
  return reduceMotion
    ? { duration: 0 }
    : { type: "spring", stiffness: 460, damping: 36, mass: 0.7 };
}