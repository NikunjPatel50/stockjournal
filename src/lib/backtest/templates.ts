import type { BacktestLeg, StrikeRule } from "@/lib/backtest/types";

function leg(
  action: BacktestLeg["action"],
  optionType: BacktestLeg["optionType"],
  offset: number
): Omit<BacktestLeg, "id"> {
  const strike: StrikeRule = { mode: "offset", offset };
  return { action, optionType, strike, lots: 1, expiry: "current" };
}

export const BACKTEST_TEMPLATES: {
  id: string;
  name: string;
  description: string;
  legs: Omit<BacktestLeg, "id">[];
}[] = [
  {
    id: "short_straddle",
    name: "Short Straddle",
    description: "Sell the at-the-money call and put.",
    legs: [leg("SELL", "CE", 0), leg("SELL", "PE", 0)],
  },
  {
    id: "short_strangle",
    name: "Short Strangle",
    description: "Sell an out-of-the-money call and put.",
    legs: [leg("SELL", "CE", 2), leg("SELL", "PE", -2)],
  },
  {
    id: "iron_condor",
    name: "Iron Condor",
    description: "Short strangle with long wings.",
    legs: [
      leg("BUY", "PE", -4),
      leg("SELL", "PE", -2),
      leg("SELL", "CE", 2),
      leg("BUY", "CE", 4),
    ],
  },
  {
    id: "iron_butterfly",
    name: "Iron Butterfly",
    description: "Short straddle with long wings.",
    legs: [
      leg("BUY", "PE", -2),
      leg("SELL", "PE", 0),
      leg("SELL", "CE", 0),
      leg("BUY", "CE", 2),
    ],
  },
  {
    id: "bull_call",
    name: "Bull Call Spread",
    description: "Buy a call and sell a higher call.",
    legs: [leg("BUY", "CE", 0), leg("SELL", "CE", 2)],
  },
  {
    id: "bear_put",
    name: "Bear Put Spread",
    description: "Buy a put and sell a lower put.",
    legs: [leg("BUY", "PE", 0), leg("SELL", "PE", -2)],
  },
  {
    id: "long_straddle",
    name: "Long Straddle",
    description: "Buy the at-the-money call and put.",
    legs: [leg("BUY", "CE", 0), leg("BUY", "PE", 0)],
  },
];

export function legsFromTemplate(templateId: string): BacktestLeg[] {
  const template = BACKTEST_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return [];
  return template.legs.map((item) => ({ ...item, id: crypto.randomUUID() }));
}
