"use client";

import { useEffect, useState } from "react";
import { reloadOnceForStaleBuild } from "@/lib/stale-build-recovery";

export default function GlobalError({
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

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0d10",
          color: "#e6e8eb",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <title>SwingTradingLog</title>
        {recovering ? (
          <p style={{ fontSize: 14, color: "#9aa3ad" }}>Loading the latest version…</p>
        ) : (
          <div style={{ textAlign: "center", padding: 24 }}>
            <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>This page couldn&apos;t load</h2>
            <p style={{ fontSize: 14, color: "#9aa3ad", margin: "0 0 16px" }}>
              Try again, or reload the browser tab.
            </p>
            <button
              onClick={() => unstable_retry()}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "none",
                background: "#10b981",
                color: "#04140d",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        )}
      </body>
    </html>
  );
}
