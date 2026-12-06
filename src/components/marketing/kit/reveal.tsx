import type { CSSProperties, ElementType, ReactNode } from "react";

/**
 * Lightweight fade-in. Pure CSS animation (see `mkt-reveal` in globals.css):
 * runs once on load and ends fully visible, so content is never hidden if JS
 * fails. Disabled under prefers-reduced-motion via a CSS override.
 */
export function Reveal({
  children,
  as: Tag = "div",
  delay = 0,
  className,
}: {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
}) {
  const Component = Tag as ElementType;
  const style: CSSProperties = {
    animation: "mkt-reveal 0.6s cubic-bezier(0.22, 1, 0.28, 1) both",
    animationDelay: delay ? `${delay}ms` : undefined,
  };
  return (
    <Component data-mkt-reveal="" style={style} className={className}>
      {children}
    </Component>
  );
}
