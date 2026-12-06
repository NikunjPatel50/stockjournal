import { describe, expect, it } from "vitest";
import {
  closedNseHourBars,
  nseHourBucketStartMs,
} from "@/lib/screener/nse-hour-bars";

describe("nse hour bars", () => {
  it("buckets 15m prints into the 9:15 IST session hour", () => {
    const nineFifteen = Date.parse("2026-11-04T09:15:00+05:30");
    const nineThirty = Date.parse("2026-11-04T09:30:00+05:30");
    expect(nseHourBucketStartMs(nineFifteen)).toBe(nineFifteen);
    expect(nseHourBucketStartMs(nineThirty)).toBe(nineFifteen);
    expect(nseHourBucketStartMs(Date.parse("2026-11-04T09:00:00+05:30"))).toBeNull();
  });

  it("drops the hour that has not closed yet", () => {
    const open = Date.parse("2026-11-04T09:15:00+05:30");
    const mid = Date.parse("2026-11-04T09:45:00+05:30");
    const next = Date.parse("2026-11-04T10:15:00+05:30");
    const bars = closedNseHourBars(
      [
        { ts: open, open: 10, high: 11, low: 9, close: 10.5 },
        { ts: mid, open: 10.5, high: 12, low: 10.4, close: 11.8 },
      ],
      mid
    );
    expect(bars).toEqual([]);

    const closed = closedNseHourBars(
      [
        { ts: open, open: 10, high: 11, low: 9, close: 10.5 },
        { ts: mid, open: 10.5, high: 12, low: 10.4, close: 11.8 },
      ],
      next
    );
    expect(closed).toEqual([
      { ts: open, open: 10, high: 12, low: 9, close: 11.8 },
    ]);
  });
});
