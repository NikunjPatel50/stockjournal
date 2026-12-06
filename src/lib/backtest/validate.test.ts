import { describe, expect, it } from "vitest";
import { createStrategyConfig } from "@/lib/backtest/defaults";
import { legsFromTemplate } from "@/lib/backtest/templates";
import { validateStrategy } from "@/lib/backtest/validate";

function valid() {
  return createStrategyConfig({
    name: "Test",
    startDate: "2026-08-03",
    endDate: "2026-08-28",
    legs: legsFromTemplate("short_straddle").map((leg, index) => ({
      ...leg,
      id: `leg-${index}`,
    })),
  });
}

describe("strategy builder validation", () => {
  it("accepts a complete strategy", () => {
    expect(validateStrategy(valid())).toEqual([]);
  });

  it("requires the start date to come before the end date", () => {
    const config = valid();
    config.endDate = config.startDate;
    expect(validateStrategy(config)).toContain("Start date must be before end date");
  });

  it("requires at least one leg", () => {
    const config = valid();
    config.legs = [];
    expect(validateStrategy(config)).toContain("Strategy must have at least one leg");
  });

  it("requires a positive stop when the stop is enabled", () => {
    const config = valid();
    config.exit.stopLoss = { enabled: true, mode: "points", value: 0 };
    expect(validateStrategy(config)).toContain("Stop-loss must be positive");
  });

  it("ignores a disabled stop of zero", () => {
    const config = valid();
    config.exit.stopLoss = { enabled: false, mode: "points", value: 0 };
    expect(validateStrategy(config)).not.toContain("Stop-loss must be positive");
  });
});
