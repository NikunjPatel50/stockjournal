import { AdminPanelButton } from "@/components/admin/admin-panel-button";
import { ChangelogButton } from "@/components/changelog/changelog-button";
import { InboxButton } from "@/components/notifications/inbox-button";
import { JournalMarketSelector } from "@/components/journal/journal-market-selector";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserProfileBadge } from "@/components/user-profile-badge";
import { cn } from "@/lib/utils";

const HEADER_CONTROL_HEIGHT_CLASS = "h-11";
const HEADER_CONTROL_SQUARE_CLASS = "size-9";
const HEADER_CONTROL_HEIGHT_COMPACT_CLASS = "h-10";
const HEADER_CONTROL_SQUARE_COMPACT_CLASS = "size-8";

export function HeaderActions({
  className,
  align = "end",
  fullWidth = false,
  profileClassName,
  themeToggleClassName,
  showProfile = true,
  compact = false,
}: {
  className?: string;
  align?: "start" | "center" | "end";
  fullWidth?: boolean;
  profileClassName?: string;
  themeToggleClassName?: string;
  /** When false, only the theme toggle is shown (e.g. sidebar footer). */
  showProfile?: boolean;
  /** Icon-only controls for narrow mobile headers. */
  compact?: boolean;
}) {
  const controlHeight = compact
    ? HEADER_CONTROL_HEIGHT_COMPACT_CLASS
    : HEADER_CONTROL_HEIGHT_CLASS;
  const controlSquare = compact
    ? HEADER_CONTROL_SQUARE_COMPACT_CLASS
    : HEADER_CONTROL_SQUARE_CLASS;

  const utilityClass = cn(
    controlSquare,
    "rounded-md border-0 bg-transparent text-muted-foreground shadow-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
    themeToggleClassName
  );

  return (
    <div
      className={cn(
        "flex min-w-0 items-center justify-end",
        compact ? "flex-wrap gap-1.5" : "flex-wrap gap-2",
        className
      )}
    >
      <JournalMarketSelector
        compact={compact}
        className={cn(controlHeight, "rounded-xl border-border/70 bg-card font-medium", compact ? "w-10" : "min-w-0 gap-2.5 px-3")}
      />
      <div role="group" aria-label="App actions" className={cn("inline-flex items-center gap-0.5 rounded-xl border border-border/70 bg-muted/60 px-1", controlHeight)}>
        <InboxButton className={utilityClass} />
        <ChangelogButton className={utilityClass} />
        <AdminPanelButton className={utilityClass} />
        <ThemeToggle className={utilityClass} />
      </div>
      {showProfile ? (
        <UserProfileBadge
          align={align}
          fullWidth={fullWidth}
          compact={compact}
          className={cn(controlHeight, "rounded-xl border-transparent bg-transparent shadow-none hover:bg-muted", compact && "w-10", profileClassName)}
        />
      ) : null}
    </div>
  );
}
