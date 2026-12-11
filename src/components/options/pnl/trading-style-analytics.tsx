import { formatInr, formatProfitFactor, isPnlTradeClosed, sumPnl, tradeEdge, type PnlTrade } from "@/lib/pnl-tracker";
import styles from "./pnl-tracker.module.css";

function winRate(wins: number, count: number) {
  return count ? `${(100 * wins / count).toFixed(1)}%` : "—";
}

function Breakdown({ title, groups }: { title: string; groups: [string, PnlTrade[]][] }) {
  const series = groups.map(([label, trades]) => ({
    label,
    count: trades.length,
    net: sumPnl(trades),
    wins: trades.filter((trade) => trade.pnl > 0).length,
  }));
  const extent = Math.max(...series.map(({ net }) => Math.abs(net))) || 1;
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      <div className={styles.tableWrap}>
        <table aria-label={title}>
          <thead><tr><th>Group</th><th>Closed</th><th>Win rate</th><th>Net P/L</th><th>Avg. P/L</th></tr></thead>
          <tbody>
            {series.map(({ label, count, net, wins }) => (
              <tr key={label}>
                <td>{label}</td><td>{count}</td><td>{winRate(wins, count)}</td>
                <td>
                  <span className="whitespace-nowrap font-semibold tabular-nums">
                    {count ? `${net > 0 ? "+" : ""}${formatInr(net)}` : "—"}
                  </span>
                  {count > 0 && (
                    <span aria-hidden="true" className="mt-1 block h-1 w-16 overflow-hidden rounded-full bg-border/50">
                      <span
                        className={`block h-full rounded-full ${net < 0 ? "bg-rose-500" : "bg-emerald-600"}`}
                        style={{ width: `${100 * Math.abs(net) / extent}%` }}
                      />
                    </span>
                  )}
                </td>
                <td>{count ? formatInr(net / count) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function TradingStyleAnalytics({ trades, year }: { trades: PnlTrade[]; year: number }) {
  const closed = trades.filter((trade) =>
    isPnlTradeClosed(trade) && (trade.exitDate || trade.date).startsWith(`${year}-`)
  );
  const edge = tradeEdge(closed);
  const net = sumPnl(closed);
  const flat = closed.length - edge.winners - edge.losers;
  const outcomes = [
    { label: "Wins", count: edge.winners, color: "bg-emerald-600" },
    { label: "Losses", count: edge.losers, color: "bg-rose-500" },
    { label: "Flat", count: flat, color: "bg-slate-400" },
  ];
  const metrics = [
    ["Net realized P/L", formatInr(net), `${closed.length} closed trades`],
    ["Win rate", winRate(edge.winners, closed.length), `${edge.winners} wins · ${edge.losers} losses · ${flat} flat`],
    ["Expectancy", closed.length ? formatInr(net / closed.length) : "—", "Average P/L per closed trade"],
    ["Profit factor", formatProfitFactor(edge.profitFactor), "Gross profit ÷ gross loss"],
    ["Average winner", edge.winners ? formatInr(edge.avgWin) : "—", "Mean gain on winning trades"],
    ["Average loser", edge.losers ? formatInr(-edge.avgLoss) : "—", "Mean loss on losing trades"],
  ];
  return (
    <div className={styles.view}>
      <header className={styles.pageHead}>
        <div><h1>Trading style</h1><p>Results for positions closed in {year}. Entries without an exit date use their recorded trade date.</p></div>
      </header>
      {closed.length === 0 ? (
        <section className={styles.card}><h2>No closed trades for {year}</h2><p>Select another year or record a completed trade in Track Trades.</p></section>
      ) : (
        <>
          <dl className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map(([label, value, detail]) => (
              <div key={label} className="bg-card p-5">
                <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                <dd className="my-2 text-2xl font-semibold tabular-nums">{value}</dd>
                <dd className="text-xs text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
          <figure className={styles.card}>
            <figcaption className="mb-4 font-medium">Closed trade outcomes</figcaption>
            <div aria-hidden="true" className="flex h-4 overflow-hidden rounded-full bg-muted">
              {outcomes.map(({ label, count, color }) => (
                <span key={label} className={color} style={{ width: winRate(count, closed.length) }} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {outcomes.map(({ label, count, color }) => (
                <span key={label} className="inline-flex items-center gap-2">
                  <i aria-hidden="true" className={`size-2 rounded-full ${color}`} />
                  {label} · {count} ({winRate(count, closed.length)})
                </span>
              ))}
            </div>
          </figure>
          <div className="grid min-w-0 gap-4 2xl:grid-cols-2">
            <Breakdown title="Equity vs. options" groups={[
              ["Equity", closed.filter((trade) => trade.category === "equity")],
              ["Options", closed.filter((trade) => trade.category === "options")],
            ]} />
            <Breakdown title="Holding style" groups={[
              ["Intraday", closed.filter((trade) => trade.exitDate === trade.date)],
              ["Overnight or longer", closed.filter((trade) => trade.exitDate !== trade.date)],
            ]} />
          </div>
        </>
      )}
    </div>
  );
}
