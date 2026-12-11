"use client";

import { useId, useState } from "react";
import { formatInr } from "@/lib/pnl-tracker";
import styles from "./pnl-period-chart.module.css";

type PnlBucket = {
  key: string;
  label: string;
  name: string;
  options: number;
  equity: number;
  total: number;
  count: number;
};

const axisNumber = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumSignificantDigits: 3,
});

function chartScale(buckets: PnlBucket[]) {
  const min = Math.min(0, ...buckets.map(({ total }) => total));
  const max = Math.max(0, ...buckets.map(({ total }) => total));
  if (min === max) return { ticks: [0], position: () => 50 };

  const roughStep = (max - min) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const unit = [1, 2, 2.5, 5, 10].find((factor) => factor >= roughStep / magnitude) ?? 10;
  const step = unit * magnitude;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);

  return {
    ticks: Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step),
    position: (value: number) => ((last - value / step) / (last - first)) * 100,
  };
}

function tone(value: number) {
  if (value > 0) return styles.profit;
  if (value < 0) return styles.loss;
  return styles.flat;
}

function signedPnl(value: number) {
  return value > 0 ? `+${formatInr(value)}` : formatInr(value);
}

export function PnlPeriodChart({
  title,
  scope,
  buckets,
}: {
  title: string;
  scope: string;
  buckets: PnlBucket[];
}) {
  const headingId = useId();
  const [selectedKey, setSelectedKey] = useState<string>();
  const [hoveredKey, setHoveredKey] = useState<string>();
  const latest = buckets.findLast((bucket) => bucket.count > 0);
  const selected = buckets.find((bucket) => bucket.key === selectedKey) ?? latest;
  const inspected = buckets.find((bucket) => bucket.key === hoveredKey) ?? selected;
  const { ticks, position } = chartScale(buckets);
  const zero = position(0);

  return (
    <section className={styles.card} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div>
          <h2 id={headingId}>{title}</h2>
          <p>Net P&amp;L · {scope}</p>
        </div>
        <div className={styles.legend}>
          <span><i className={styles.profit} aria-hidden="true" />Profit</span>
          <span><i className={styles.loss} aria-hidden="true" />Loss</span>
        </div>
      </header>

      <div className={styles.chart}>
        <div className={styles.axis} aria-hidden="true">
          {ticks.map((tick) => (
            <div
              key={tick}
              className={tick === 0 ? styles.zeroLine : styles.gridLine}
              style={{ top: `${position(tick)}%` }}
            >
              <span>{axisNumber.format(tick)}</span>
            </div>
          ))}
        </div>
        <div className={styles.columns} onPointerLeave={() => setHoveredKey(undefined)}>
          {buckets.map((bucket) => {
            const end = position(bucket.total);
            const tradeLabel = `${bucket.count} ${bucket.count === 1 ? "trade" : "trades"}`;
            return (
              <button
                key={bucket.key}
                type="button"
                className={styles.column}
                aria-label={`${bucket.name}, ${bucket.count ? `${signedPnl(bucket.total)}, ` : ""}${tradeLabel}`}
                aria-pressed={bucket === selected}
                data-inspected={bucket === inspected}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setHoveredKey(bucket.key);
                }}
                onFocus={() => {
                  setHoveredKey(undefined);
                  setSelectedKey(bucket.key);
                }}
                onClick={() => setSelectedKey(bucket.key)}
              >
                {bucket.total !== 0 ? (
                  <span
                    aria-hidden="true"
                    className={`${styles.bar} ${tone(bucket.total)}`}
                    style={{ top: `${Math.min(end, zero)}%`, height: `${Math.abs(zero - end)}%` }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={bucket.count ? styles.flatMark : styles.emptyMark}
                    style={{ top: `${zero}%` }}
                  />
                )}
                <span className={styles.label} aria-hidden="true">{bucket.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {inspected?.count ? (
        <dl className={styles.details}>
          <div>
            <dt>{inspected.name}</dt>
            <dd className={`${styles.net} ${tone(inspected.total)}`}>{signedPnl(inspected.total)}</dd>
          </div>
          <div>
            <dt>Options</dt>
            <dd>{signedPnl(inspected.options)}</dd>
          </div>
          <div>
            <dt>Equity</dt>
            <dd>{signedPnl(inspected.equity)}</dd>
          </div>
          <div>
            <dt>Trades</dt>
            <dd>{inspected.count}</dd>
          </div>
        </dl>
      ) : (
        <p className={styles.empty}>
          {inspected ? `No trades · ${inspected.name}` : "No trades in this period"}
        </p>
      )}
    </section>
  );
}
