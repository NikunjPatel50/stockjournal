import type { BacktestResult, BacktestTrade } from "@/lib/backtest/types";

function csvCell(value: string | number) {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function tradesToCsv(trades: BacktestTrade[]) {
  const header = [
    "date",
    "entry",
    "exit",
    "reason",
    "legs",
    "gross_pnl",
    "costs",
    "pnl",
    "equity",
  ];
  const lines = trades.map((trade) =>
    [
      trade.date,
      trade.entryTime,
      trade.exitTime,
      trade.exitReason,
      trade.legs
        .map(
          (leg) =>
            `${leg.action} ${leg.optionType} ${leg.strike} @ ${leg.entryPrice}/${leg.exitPrice}`
        )
        .join(" | "),
      trade.grossPnl,
      trade.costs,
      trade.pnl,
      trade.equity,
    ]
      .map(csvCell)
      .join(",")
  );
  return [header.join(","), ...lines].join("\n");
}

export function summaryToCsv(result: BacktestResult) {
  const rows = Object.entries(result.summary).map(([key, value]) =>
    [key, value ?? ""].map(csvCell).join(",")
  );
  return ["metric,value", ...rows].join("\n");
}

export function downloadText(filename: string, contents: string, type = "text/csv") {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadEquityPng(
  points: { date: string; equity: number; drawdown: number }[],
  filename: string
) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (points.length === 0) return;
  const values = points.flatMap((point) => [point.equity, point.drawdown]);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const pad = 36;
  const scaleX = (index: number) =>
    pad + (index / Math.max(points.length - 1, 1)) * (canvas.width - pad * 2);
  const scaleY = (value: number) =>
    pad + ((max - value) / Math.max(max - min, 1)) * (canvas.height - pad * 2);
  ctx.strokeStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(pad, scaleY(0));
  ctx.lineTo(canvas.width - pad, scaleY(0));
  ctx.stroke();
  const draw = (key: "equity" | "drawdown", color: string) => {
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = scaleX(index);
      const y = scaleY(point[key]);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  draw("drawdown", "#fb7185");
  draw("equity", "#34d399");
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  });
}
