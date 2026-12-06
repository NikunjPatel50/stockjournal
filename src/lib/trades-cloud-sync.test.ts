import { describe, expect, it } from "vitest";
import type { JournalTrade } from "@/lib/journal-types";
import {
  mergeJournalTradePair,
  mergeTradesByRecency,
} from "@/lib/trades-cloud-sync";

function trade(
  partial: Partial<JournalTrade> & Pick<JournalTrade, "status">
): JournalTrade {
  return {
    id: "muthoot",
    ticker: "MUTHOOTFIN",
    assetClass: "Options",
    direction: "Short",
    outcome: "Breakeven",
    strategy: "Bull Put Spread",
    tags: [],
    entryDate: "2026-10-30T09:30:00",
    exitDate: "",
    entryPrice: 32.2,
    exitPrice: 0,
    quantity: 1,
    fees: 0,
    stopLoss: 0,
    profitTarget: 0,
    pnl: 0,
    roi: 0,
    holdTimeHours: 0,
    riskReward: "",
    plannedRisk: 0,
    realizedRisk: 0,
    mindset: 0,
    notes: "",
    psychology: [],
    executions: [],
    screenshots: [],
    listingMarket: "IN_NSE",
    ...partial,
  };
}

describe("mergeJournalTradePair", () => {
  it("keeps a production close even when localhost is newer and has no exit price", () => {
    const local = trade({ status: "Active" });
    const remote = trade({
      status: "Closed",
      exitDate: "2026-11-06T15:20:00",
      exitPrice: 0,
    });
    expect(mergeJournalTradePair(local, remote, Date.now(), 1)).toEqual(remote);
  });

  it("does not bring back a trade deleted locally while the cloud copy is older", () => {
    const kept = trade({ id: "kept", status: "Closed", exitDate: "2026-11-01T10:00:00" });
    const removed = trade({ id: "removed", status: "Closed", exitDate: "2026-11-02T10:00:00" });
    const merged = mergeTradesByRecency([kept], 200, [kept, removed], 100);
    expect(merged.map((row) => row.id)).toEqual(["kept"]);
  });

  it("keeps a trade created locally when the cloud snapshot is older", () => {
    const existing = trade({ id: "existing", status: "Closed", exitDate: "2026-11-01T10:00:00" });
    const created = trade({ id: "created", status: "Active" });
    const merged = mergeTradesByRecency(
      [existing, created],
      200,
      [existing],
      100
    );
    expect(merged.map((row) => row.id).sort()).toEqual(["created", "existing"]);
  });

  it("drops a local trade when a newer cloud snapshot no longer has it", () => {
    const kept = trade({ id: "kept", status: "Closed", exitDate: "2026-11-01T10:00:00" });
    const removed = trade({ id: "removed", status: "Active" });
    const merged = mergeTradesByRecency([kept, removed], 100, [kept], 200);
    expect(merged.map((row) => row.id)).toEqual(["kept"]);
  });

  it("keeps a local close over a stale open cloud copy", () => {
    const local = trade({
      status: "Closed",
      exitDate: "2026-11-06T15:20:00",
      exitPrice: 18.4,
    });
    const remote = trade({ status: "Active" });
    expect(mergeJournalTradePair(local, remote, 1, Date.now())).toEqual(local);
  });
});
