export function tradingViewDailyUrl(ticker: string, assetClass: string) {
  const symbol = ticker.trim().toUpperCase().replace(/[:/]/g, "");
  if (!symbol || symbol === "–") return null;
  const kind = assetClass.trim().toLowerCase();
  let chart = symbol;
  if (kind === "forex") chart = `FX:${symbol.replace(/[^A-Z]/g, "").slice(0, 6)}`;
  else if (kind === "crypto") chart = `BINANCE:${symbol.replace(/[^A-Z0-9]/g, "")}USDT`;
  else if (!symbol.includes(":")) chart = `NSE:${symbol}`;
  return `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(chart)}&interval=D`;
}
