import { describe, expect, it } from "vitest";
import {
  detectSupertrendFlip,
  supertrendSeries,
  type SupertrendBar,
} from "@/lib/screener/supertrend";

function barsFromCloses(closes: number[]): SupertrendBar[] {
  return closes.map((close, index) => {
    const noise = 0.4;
    return {
      ts: 1_700_000_000_000 + index * 3_600_000,
      open: close - 0.1,
      high: close + noise,
      low: close - noise,
      close,
    };
  });
}

describe("supertrend", () => {
  it("turns green after a sustained rally through the band", () => {
    const down = Array.from({ length: 40 }, (_, i) => 100 - i * 0.4);
    const up = Array.from({ length: 30 }, (_, i) => 84 + i * 1.6);
    const series = supertrendSeries(barsFromCloses([...down, ...up]));
    const last = [...series].reverse().find((point) => point != null);
    expect(last?.direction).toBe("up");
  });

  it("flags only the bar where direction changes", () => {
    const down = Array.from({ length: 40 }, (_, i) => 120 - i * 0.5);
    const bounce = Array.from({ length: 40 }, (_, i) => 100 + i * 3);
    const all = barsFromCloses([...down, ...bounce]);
    const series = supertrendSeries(all);
    const flipAt = series.findIndex(
      (point, index) =>
        point != null &&
        series[index - 1]?.direction === "down" &&
        point.direction === "up"
    );
    expect(flipAt).toBeGreaterThan(0);

    const atFlip = detectSupertrendFlip(all.slice(0, flipAt + 1));
    expect(atFlip?.direction).toBe("up");

    const stillListed = detectSupertrendFlip(all.slice(0, flipAt + 4));
    expect(stillListed?.direction).toBe("up");

    const expired = detectSupertrendFlip(all.slice(0, flipAt + 8));
    expect(expired).toBeNull();

    const afterHours = detectSupertrendFlip(all.slice(0, flipAt + 2));
    expect(afterHours?.direction).toBe("up");
  });

  it("ignores a touch that has not closed through the previous line", () => {
    const down = Array.from({ length: 40 }, (_, i) => 120 - i * 0.2);
    const all = barsFromCloses([...down, 112.05]);
    const series = supertrendSeries(all);
    const last = [...series].reverse().find((point) => point != null);
    const prior = [...series]
      .reverse()
      .filter((point) => point != null)
      .at(1);
    if (last && prior && last.direction !== prior.direction) {
      expect(detectSupertrendFlip(all)).toBeNull();
    } else {
      expect(detectSupertrendFlip(all)).toBeNull();
    }
  });
});
