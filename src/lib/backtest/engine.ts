import { dteDays, isExpirySession, resolveExpiry } from "@/lib/backtest/calendar";
import { optionDelta, optionMark, roundMoney } from "@/lib/backtest/pricing";
import type { TradingSession } from "@/lib/backtest/sessions";
import {
  UNDERLYING_SPECS,
  type BacktestLeg,
  type BacktestResult,
  type BacktestStrategyConfig,
  type BacktestTrade,
  type BacktestTradeLeg,
  type ExitReason,
  type StrikeRule,
} from "@/lib/backtest/types";

export type BacktestProgress = {
  done: number;
  total: number;
};

type OpenLeg = BacktestTradeLeg & { entryMinute: number };

function parseTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function formatTime(minute: number) {
  const hour = Math.floor(minute / 60);
  const min = minute % 60;
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function signOf(action: "BUY" | "SELL") {
  return action === "BUY" ? 1 : -1;
}

function applyEntrySlip(action: "BUY" | "SELL", mark: number, slip: number) {
  const filled = action === "BUY" ? mark + slip : mark - slip;
  return roundMoney(Math.max(0.05, filled));
}

function applyExitSlip(action: "BUY" | "SELL", mark: number, slip: number) {
  const filled = action === "BUY" ? mark - slip : mark + slip;
  return roundMoney(Math.max(0, filled));
}

function resolveStrike(
  rule: StrikeRule,
  spot: number,
  step: number,
  leg: BacktestLeg,
  dte: number
) {
  const atm = Math.round(spot / step) * step;
  if (rule.mode === "offset") return atm + rule.offset * step;
  let best = atm;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let offset = -20; offset <= 20; offset += 1) {
    const strike = atm + offset * step;
    if (strike <= 0) continue;
    const years = Math.max(dte, 0.25) / 365;
    const score =
      rule.mode === "premium"
        ? Math.abs(optionMark({ spot, strike, type: leg.optionType, dteDays: dte }) - rule.target)
        : Math.abs(optionDelta({ spot, strike, years, type: leg.optionType }) - rule.target);
    if (score < bestDistance) {
      best = strike;
      bestDistance = score;
    }
  }
  return best;
}

function lotsFor(config: BacktestStrategyConfig, spot: number, legLots: number) {
  const spec = UNDERLYING_SPECS[config.underlying];
  const base =
    config.sizing.mode === "lots"
      ? config.sizing.lots
      : Math.max(
          1,
          Math.floor((config.capital * (config.sizing.capitalPct / 100)) / (spot * spec.lot * 0.12))
        );
  return Math.max(1, base * Math.max(1, legLots));
}

function openLegs(
  config: BacktestStrategyConfig,
  session: TradingSession,
  spot: number,
  minute: number
): OpenLeg[] {
  const spec = UNDERLYING_SPECS[config.underlying];
  return config.legs.map((leg) => {
    const expiry = resolveExpiry({
      session: session.date,
      underlying: config.underlying,
      cycle: config.expiryCycle,
      slot: leg.expiry,
    });
    const dte = dteDays(session.date, expiry);
    const strike = resolveStrike(leg.strike, spot, spec.step, leg, dte);
    const mark = optionMark({ spot, strike, type: leg.optionType, dteDays: dte });
    return {
      action: leg.action,
      optionType: leg.optionType,
      strike,
      expiry,
      lots: lotsFor(config, spot, leg.lots),
      entryPrice: applyEntrySlip(leg.action, mark, config.costs.slippagePoints),
      exitPrice: 0,
      entryMinute: minute,
    };
  });
}

function markLeg(leg: OpenLeg, session: TradingSession, spot: number) {
  return optionMark({
    spot,
    strike: leg.strike,
    type: leg.optionType,
    dteDays: dteDays(session.date, leg.expiry),
  });
}

function mtm(legs: OpenLeg[], marks: number[], lot: number) {
  return legs.reduce((sum, leg, index) => {
    return sum + signOf(leg.action) * (marks[index] - leg.entryPrice) * lot * leg.lots;
  }, 0);
}

function combinedPremium(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0);
}

function adverseMove(entry: number, current: number, credit: boolean) {
  return credit ? current - entry : entry - current;
}

function tradeCosts(
  config: BacktestStrategyConfig,
  legs: OpenLeg[],
  lot: number
) {
  const orders = legs.length * 2;
  const brokerage = config.costs.brokeragePerOrder * orders;
  let sellTurnover = 0;
  let turnover = 0;
  for (const leg of legs) {
    const entryNotional = leg.entryPrice * lot * leg.lots;
    const exitNotional = leg.exitPrice * lot * leg.lots;
    turnover += entryNotional + exitNotional;
    if (leg.action === "SELL") sellTurnover += entryNotional;
    if (leg.action === "BUY") sellTurnover += exitNotional;
  }
  const stt = sellTurnover * (config.costs.sttPct / 100);
  const exchange = turnover * (config.costs.exchangePct / 100);
  return roundMoney(brokerage + stt + exchange);
}

function grossPnl(legs: OpenLeg[], lot: number) {
  return roundMoney(
    legs.reduce((sum, leg) => {
      return sum + signOf(leg.action) * (leg.exitPrice - leg.entryPrice) * lot * leg.lots;
    }, 0)
  );
}

function emptySummary(capital: number): BacktestResult["summary"] {
  return {
    netPnl: 0,
    grossPnl: 0,
    trades: 0,
    winRate: 0,
    averageWin: 0,
    averageLoss: 0,
    profitFactor: null,
    maxDrawdown: 0,
    maxDrawdownPct: 0,
    returnOnCapital: 0,
    sharpe: 0,
    averageDurationMinutes: 0,
  };
}

function summarize(trades: BacktestTrade[], capital: number, daily: { pnl: number }[]): BacktestResult["summary"] {
  if (trades.length === 0) return emptySummary(capital);
  const wins = trades.filter((trade) => trade.pnl > 0);
  const losses = trades.filter((trade) => trade.pnl < 0);
  const grossWin = wins.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.pnl, 0);
  const net = trades.reduce((sum, trade) => sum + trade.pnl, 0);
  const gross = trades.reduce((sum, trade) => sum + trade.grossPnl, 0);
  let peak = capital;
  let maxDd = 0;
  let maxDdPct = 0;
  let equity = capital;
  for (const trade of trades) {
    equity += trade.pnl;
    peak = Math.max(peak, equity);
    const dd = equity - peak;
    if (dd < maxDd) {
      maxDd = dd;
      maxDdPct = peak > 0 ? (dd / peak) * 100 : 0;
    }
  }
  const returns = daily.map((day) => day.pnl / Math.max(capital, 1));
  const mean = returns.reduce((sum, value) => sum + value, 0) / Math.max(returns.length, 1);
  const variance =
    returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    Math.max(returns.length, 1);
  const std = Math.sqrt(variance);
  const duration = trades.reduce((sum, trade) => {
    return sum + (parseTime(trade.exitTime) - parseTime(trade.entryTime));
  }, 0);
  return {
    netPnl: roundMoney(net),
    grossPnl: roundMoney(gross),
    trades: trades.length,
    winRate: (wins.length / trades.length) * 100,
    averageWin: wins.length ? roundMoney(grossWin / wins.length) : 0,
    averageLoss: losses.length ? roundMoney(grossLoss / losses.length) : 0,
    profitFactor: grossLoss < 0 ? roundMoney(grossWin / Math.abs(grossLoss)) : wins.length ? null : 0,
    maxDrawdown: roundMoney(maxDd),
    maxDrawdownPct: roundMoney(maxDdPct),
    returnOnCapital: roundMoney((net / Math.max(capital, 1)) * 100),
    sharpe: std === 0 ? 0 : roundMoney((mean / std) * Math.sqrt(252)),
    averageDurationMinutes: Math.round(duration / trades.length),
  };
}

function histogram(trades: BacktestTrade[]) {
  if (trades.length === 0) return [];
  const values = trades.map((trade) => trade.pnl);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const bins = 8;
  const width = max === min ? 1 : (max - min) / bins;
  const counts = Array.from({ length: bins }, () => 0);
  for (const value of values) {
    const index = Math.min(bins - 1, Math.floor((value - min) / width));
    counts[index] += 1;
  }
  return counts.map((count, index) => {
    const from = min + index * width;
    return { label: `${Math.round(from)}`, count };
  });
}

function shouldEnter(config: BacktestStrategyConfig, session: TradingSession) {
  if (!config.entry.days.includes(session.weekday)) return false;
  const expiry = isExpirySession(session.date, config.underlying, config.expiryCycle);
  if (config.entry.expiryDay === "expiry" && !expiry) return false;
  if (config.entry.expiryDay === "non_expiry" && expiry) return false;
  return true;
}

function riskHit(
  rule: BacktestStrategyConfig["exit"]["stopLoss"],
  entryPremium: number,
  currentPremium: number,
  credit: boolean,
  kind: "sl" | "target"
) {
  if (!rule.enabled) return false;
  const move = adverseMove(entryPremium, currentPremium, credit);
  const directed = kind === "sl" ? move : -move;
  if (rule.mode === "points") return directed >= rule.value;
  return directed >= entryPremium * (rule.value / 100);
}

export function runBacktest(
  config: BacktestStrategyConfig,
  sessions: TradingSession[],
  options?: {
    signal?: AbortSignal;
    onProgress?: (progress: BacktestProgress) => void;
  }
): BacktestResult {
  const spec = UNDERLYING_SPECS[config.underlying];
  const entryMinute = parseTime(config.entry.time);
  const exitMinute = parseTime(config.exit.time);
  const trades: BacktestTrade[] = [];
  let equity = config.capital;
  const dailyMap = new Map<string, number>();

  sessions.forEach((session, index) => {
    options?.onProgress?.({ done: index, total: sessions.length });
    if (options?.signal?.aborted) {
      throw new DOMException("Backtest cancelled", "AbortError");
    }
    if (!shouldEnter(config, session)) return;

    let reentries = 0;
    let looking = true;
    let open: OpenLeg[] | null = null;
    let peak = 0;
    let trailArmed = false;

    const closeTrade = (legs: OpenLeg[], minute: number, reason: ExitReason, spot: number) => {
      const filled = legs.map((leg) => ({
        ...leg,
        exitPrice: applyExitSlip(
          leg.action,
          markLeg(leg, session, spot),
          config.costs.slippagePoints
        ),
      }));
      const gross = grossPnl(filled, spec.lot);
      const costs = tradeCosts(config, filled, spec.lot);
      const pnl = roundMoney(gross - costs);
      equity = roundMoney(equity + pnl);
      dailyMap.set(session.date, roundMoney((dailyMap.get(session.date) ?? 0) + pnl));
      trades.push({
        id: `${session.date}-${trades.length + 1}`,
        date: session.date,
        entryTime: formatTime(filled[0]?.entryMinute ?? minute),
        exitTime: formatTime(minute),
        exitReason: reason,
        reentryIndex: reentries,
        legs: filled.map(({ entryMinute: _entry, ...leg }) => leg),
        grossPnl: gross,
        costs,
        pnl,
        equity,
      });
    };

    for (const bar of session.bars) {
      if (looking) {
        if (bar.minute < entryMinute) continue;
        open = openLegs(config, session, bar.spot, bar.minute);
        peak = 0;
        trailArmed = false;
        looking = false;
        continue;
      }
      if (!open) break;
      const marks = open.map((leg) => markLeg(leg, session, bar.spot));
      const profit = mtm(open, marks, spec.lot);
      peak = Math.max(peak, profit);
      const entryCombined = combinedPremium(open.map((leg) => leg.entryPrice));
      const currentCombined = combinedPremium(marks);
      const credit =
        open
          .filter((leg) => leg.action === "SELL")
          .reduce((sum, leg) => sum + leg.entryPrice, 0) >=
        open
          .filter((leg) => leg.action === "BUY")
          .reduce((sum, leg) => sum + leg.entryPrice, 0);

      let reason: ExitReason | null = null;
      if (config.exit.stopLoss.mode === "combined_pct" || config.exit.stopLoss.mode === "points" || config.exit.stopLoss.mode === "premium_pct") {
        if (
          config.exit.stopLoss.mode === "combined_pct"
            ? riskHit(config.exit.stopLoss, entryCombined, currentCombined, credit, "sl")
            : open.some((leg, legIndex) =>
                riskHit(config.exit.stopLoss, leg.entryPrice, marks[legIndex], leg.action === "SELL", "sl")
              )
        ) {
          reason = "sl";
        }
      }
      if (!reason) {
        if (
          config.exit.target.mode === "combined_pct"
            ? riskHit(config.exit.target, entryCombined, currentCombined, credit, "target")
            : open.some((leg, legIndex) =>
                riskHit(config.exit.target, leg.entryPrice, marks[legIndex], leg.action === "SELL", "target")
              )
        ) {
          reason = "target";
        }
      }
      if (!reason && config.exit.combinedSl.enabled && profit <= -config.exit.combinedSl.value) {
        reason = "combined_sl";
      }
      if (!reason && config.exit.combinedTarget.enabled && profit >= config.exit.combinedTarget.value) {
        reason = "combined_target";
      }
      if (config.exit.trailing.enabled && peak >= config.exit.trailing.activateAfter) {
        trailArmed = true;
      }
      if (!reason && trailArmed && profit <= peak - config.exit.trailing.trailBy) {
        reason = "trailing";
      }
      const expiryToday = open.some((leg) => leg.expiry === session.date);
      if (!reason && expiryToday && bar.minute >= exitMinute) reason = "expiry";
      if (!reason && bar.minute >= exitMinute) reason = "time";
      if (!reason) continue;

      closeTrade(open, bar.minute, reason, bar.spot);
      const canReenter =
        config.reentry.enabled &&
        reentries < config.reentry.maxCount &&
        (reason === "sl" || reason === "combined_sl" || reason === "trailing") &&
        bar.minute < exitMinute;
      open = null;
      if (canReenter) {
        reentries += 1;
        looking = true;
      } else {
        break;
      }
    }
  });

  options?.onProgress?.({ done: sessions.length, total: sessions.length });

  const daily = [...dailyMap.entries()].map(([date, pnl]) => ({ date, pnl }));
  const monthlyMap = new Map<string, number>();
  for (const day of daily) {
    const month = day.date.slice(0, 7);
    monthlyMap.set(month, roundMoney((monthlyMap.get(month) ?? 0) + day.pnl));
  }
  let curve = config.capital;
  let peak = config.capital;
  const equityCurve = daily.map((day) => {
    curve = roundMoney(curve + day.pnl);
    peak = Math.max(peak, curve);
    return { date: day.date, equity: curve, drawdown: roundMoney(curve - peak) };
  });

  return {
    summary: summarize(trades, config.capital, daily),
    equity: equityCurve,
    daily,
    monthly: [...monthlyMap.entries()].map(([month, pnl]) => ({ month, pnl })),
    histogram: histogram(trades),
    trades,
  };
}
