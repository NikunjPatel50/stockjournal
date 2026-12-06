"use client";

import dynamic from "next/dynamic";

const PnlTracker = dynamic(
  () =>
    import("@/components/options/pnl/pnl-tracker").then((mod) => ({
      default: mod.PnlTracker,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Loading P/L tracker…
      </div>
    ),
  }
);

export function PnlTrackerClient({ userId }: { userId: string }) {
  return <PnlTracker userId={userId} />;
}
