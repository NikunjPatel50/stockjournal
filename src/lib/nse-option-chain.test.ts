import { describe, expect, it } from "vitest";
import { snapListedExpiry } from "@/lib/nse-option-chain";

describe("snapListedExpiry", () => {
  const listed = ["2026-11-23", "2026-12-29", "2027-01-25"];

  it("keeps a date that is already listed", () => {
    expect(snapListedExpiry(listed, "2026-12-29")).toBe("2026-12-29");
  });

  it("maps a non-listed date onto the next listed expiry", () => {
    expect(snapListedExpiry(listed, "2026-12-05")).toBe("2026-12-29");
  });
});
