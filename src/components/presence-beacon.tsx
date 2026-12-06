"use client";

import { useEffect } from "react";
import { touchLastSeen } from "@/app/actions/presence";

const GAP_MS = 5 * 60 * 1000;

export function PresenceBeacon() {
  useEffect(() => {
    let cancelled = false;

    const ping = () => {
      if (cancelled || document.visibilityState === "hidden") return;
      void touchLastSeen();
    };

    ping();
    const timer = window.setInterval(ping, GAP_MS);
    document.addEventListener("visibilitychange", ping);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, []);

  return null;
}
