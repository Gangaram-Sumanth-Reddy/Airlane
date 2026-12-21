"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { bookingListUrl, formatDay } from "@/lib/operations-filters";
import s from "./dashboard.module.css";

type Bucket = { from: string; to: string; total: number; completed: number };

const number = new Intl.NumberFormat("en-IN");
const shortDate = (date: string) => formatDay(date, { day: "numeric", month: "short" });

function dateLabel({ from, to }: Bucket) {
  return from === to ? formatDay(from) : shortDate(from) + " – " + formatDay(to);
}

export function BookingTrendChart({ buckets }: { buckets: Bucket[] }) {
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();
  const peak = Math.max(1, ...buckets.map(bucket => bucket.total));
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = Math.max(1, Math.ceil(peak / (4 * unit)) * unit);
  const ticks = [4, 3, 2, 1, 0].map(n => n * step);
  const selected = active === null ? undefined : buckets[active];

  useEffect(() => {
    if (active === null) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setActive(null);
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [active]);

  return <div className={s.chart}>
    <div className={s.legend}><span><i/>Bookings</span><span><i/>Completed</span></div>
    <div className={s.axis} aria-hidden="true">{ticks.map(tick => <span key={tick}>{number.format(tick)}</span>)}</div>
    <div className={s.plot}
      onPointerLeave={event => { if (event.pointerType !== "touch") setActive(null); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(null); }}>
      <div className={s.gridLines} aria-hidden="true">{ticks.map(tick => <i key={tick}/>)}</div>
      {buckets.map((bucket, index) => {
        const range = { from: bucket.from, to: bucket.to };
        const label = dateLabel(bucket);
        const daily = bucket.from === bucket.to;
        const describedBy = active === index ? tooltipId : undefined;
        return <div className={s.bucket} key={bucket.from} data-active={active === index}
          onPointerEnter={event => { if (event.pointerType !== "touch") setActive(index); }}
          onFocus={() => setActive(index)}>
          <div className={s.bars} data-single={bucket.total > 0 && bucket.completed === 0}>
            {(["total", "completed"] as const).map(series => {
              const value = bucket[series];
              const href = series === "total" ? bookingListUrl(range) : bookingListUrl({ ...range, queue: "Completed" });
              return <Link key={series} data-series={series} href={href} aria-describedby={describedBy}
                aria-label={label + ", " + number.format(value) + (series === "total" ? " bookings" : " completed rides")}>
                <i aria-hidden="true" style={{ height: value / ticks[0] * 100 + "%" }}/>
              </Link>;
            })}
          </div>
          <Link className={s.tick} href={bookingListUrl(range)} aria-label={"View bookings for " + label} aria-describedby={describedBy}>
            <span>{daily ? formatDay(bucket.from, { weekday: "short" }) : shortDate(bucket.from)}</span>
            <span>{daily ? shortDate(bucket.from) : "– " + shortDate(bucket.to)}</span>
          </Link>
        </div>;
      })}
      {active !== null && selected && <div key={selected.from} role="tooltip" id={tooltipId} className={s.trendTip}
        style={{ left: active < buckets.length / 2
          ? `clamp(0px, calc(${100 * (active + 1) / buckets.length}% + 4px), calc(100% - var(--tip-width)))`
          : `clamp(0px, calc(${100 * active / buckets.length}% - var(--tip-width) - 4px), calc(100% - var(--tip-width)))` }}>
        <strong>{dateLabel(selected)}</strong>
        <span><i/>Bookings<b>{number.format(selected.total)}</b></span>
        <span><i/>Completed<b>{number.format(selected.completed)}</b></span>
      </div>}
    </div>
  </div>;
}
