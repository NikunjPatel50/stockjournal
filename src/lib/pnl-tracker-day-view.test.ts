import { describe, expect, it } from "vitest";
import {
  closedTradesOn,
  dedupePnlTrades,
  openTradesAsOf,
  type PnlTrade,
} from "./pnl-tracker";

function trade(partial: Partial<PnlTrade> & Pick<PnlTrade, "id" | "date">): PnlTrade {
  return {
    category: "equity",
    instrument: "TEST",
    pnl: 0,
    note: "",
    capital: 10_000,
    quantity: 10,
    entryPrice: 1000,
    exitPrice: null,
    exitDate: null,
    ...partial,
  };
}

describe("day view open / closed scopes", () => {
  const openLeg = trade({ id: "open-1", date: "2026-12-05" });

  it("carries open trades forward until closed", () => {
    expect(openTradesAsOf([openLeg], "2026-12-05")).toHaveLength(1);
    expect(openTradesAsOf([openLeg], "2026-12-08")).toHaveLength(1);
    expect(openTradesAsOf([openLeg], "2026-12-04")).toHaveLength(0);
  });

  it("drops closed trades from open list and books on exit day", () => {
    const closed = trade({
      id: "closed-1",
      date: "2026-12-05",
      exitDate: "2026-12-08",
      exitPrice: 1100,
      pnl: 1000,
    });
    expect(openTradesAsOf([closed], "2026-12-09")).toHaveLength(0);
    expect(closedTradesOn([closed], "2026-12-05")).toHaveLength(0);
    expect(closedTradesOn([closed], "2026-12-08")).toHaveLength(1);
  });
});

describe("dedupePnlTrades", () => {
  it("collapses exact duplicate entries with the same id", () => {
    const first = trade({ id: "mxe772opsrpk", date: "2026-12-09", pnl: 450, exitPrice: 1045, exitDate: "2026-12-09" });
    const copy = { ...first };
    const result = dedupePnlTrades([first, copy]);
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("mxe772opsrpk");
  });

  it("prefers the closed trade when an open/closed pair shares an id", () => {
    const staleOpen = trade({ id: "mxe772opsrpk", date: "2026-12-09", pnl: 0, exitPrice: null, exitDate: null });
    const closed = trade({ id: "mxe772opsrpk", date: "2026-12-09", pnl: 450, exitPrice: 1045, exitDate: "2026-12-09" });
    const result = dedupePnlTrades([staleOpen, closed]);
    expect(result).toHaveLength(1);
    expect(result[0]?.pnl).toBe(450);
    expect(result[0]?.exitPrice).toBe(1045);
  });

  it("disambiguates distinct trades that collide on id", () => {
    const first = trade({ id: "mxe772opsrpk", date: "2026-12-09", instrument: "TCS", pnl: 100, exitPrice: 1010, exitDate: "2026-12-09" });
    const second = trade({ id: "mxe772opsrpk", date: "2026-12-09", instrument: "INFY", pnl: -50, exitPrice: 995, exitDate: "2026-12-09" });
    const result = dedupePnlTrades([first, second]);
    expect(result).toHaveLength(2);
    expect(new Set(result.map((row) => row.id)).size).toBe(2);
  });
});