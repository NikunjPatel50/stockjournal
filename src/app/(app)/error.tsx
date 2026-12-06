"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reloadOnceForStaleBuild } from "@/lib/stale-build-recovery";

export default function AppError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const [recovering, setRecovering] = useState(true);

  useEffect(() => {
    console.error(error);
    if (!reloadOnceForStaleBuild()) setRecovering(false);
  }, [error]);

  if (recovering) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        <RotateCw className="mr-2 size-4 animate-spin" />
        Loading the latest version…
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <AlertTriangle className="size-6 text-muted-foreground" />
      <h2 className="text-lg font-semibold">This page couldn&apos;t load</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        Something went wrong while loading this page. Try again, or reload the browser tab.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => unstable_retry()}>
          Try again
        </Button>
        <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    </div>
  );
}
