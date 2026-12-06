import { describe, expect, it } from "vitest";
import { weeklyCheckInId, weeklyCheckInMonday } from "@/lib/weekly-checkin";

describe("weeklyCheckInMonday", () => {
  it("releases this week's note after Monday 06:00", () => {
    const mondayMorning = new Date(2026, 10, 2, 9, 0, 0);
    expect(weeklyCheckInId(mondayMorning)).toBe("2026-11-02");
    expect(weeklyCheckInMonday(mondayMorning).getDate()).toBe(2);
  });

  it("keeps last week's note before Monday 06:00", () => {
    const mondayNight = new Date(2026, 10, 2, 5, 0, 0);
    expect(weeklyCheckInId(mondayNight)).toBe("2026-10-26");
  });

  it("stays on this Monday through Sunday", () => {
    const sunday = new Date(2026, 10, 8, 21, 0, 0);
    expect(weeklyCheckInId(sunday)).toBe("2026-11-02");
  });
});
