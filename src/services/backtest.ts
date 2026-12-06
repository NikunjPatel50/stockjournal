import { runBacktest, type BacktestProgress } from "@/lib/backtest/engine";
import { getHistoryAdapter } from "@/lib/backtest/sessions";
import type { BacktestResult, BacktestStrategyConfig } from "@/lib/backtest/types";
import { validateStrategy } from "@/lib/backtest/validate";

export type BacktestJob = {
  signal?: AbortSignal;
  onProgress?: (progress: BacktestProgress) => void;
};

export async function executeBacktest(
  config: BacktestStrategyConfig,
  job: BacktestJob = {}
): Promise<BacktestResult> {
  const errors = validateStrategy(config);
  if (errors.length > 0) {
    throw new Error(errors[0]);
  }
  const sessions = getHistoryAdapter().sessions({
    underlying: config.underlying,
    from: config.startDate,
    to: config.endDate,
  });
  await Promise.resolve();
  return runBacktest(config, sessions, job);
}
