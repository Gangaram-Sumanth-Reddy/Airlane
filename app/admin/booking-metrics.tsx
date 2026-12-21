import Link from "next/link";
import { ArrowDown, ArrowUp, CalendarDays, Check, Clock3, X } from "lucide-react";
import type { bookingSummary, Range } from "@/lib/dashboard";
import { bookingListUrl } from "@/lib/operations-filters";
import s from "./dashboard.module.css";

const cards = [
  { key: "total", label: "Total Bookings", icon: CalendarDays, filter: {} },
  { key: "completed", label: "Completed Rides", icon: Check, filter: { queue: "Completed" } },
  { key: "upcoming", label: "Upcoming Pickups", icon: Clock3, filter: { queue: "Upcoming", trip: "Airport Pickup" } },
  { key: "cancelled", label: "Cancelled Bookings", icon: X, filter: { queue: "Cancelled" } },
] as const;

function Sparkline({ values, id }: { values: number[]; id: string }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values.map((n, i) => [i * 100 / (values.length - 1), 36 - n / max * 29]);
  const path = points.map(([x,y], i) => {
    if (!i) return 'M' + x + ' ' + y;
    const [prevX, prevY] = points[i-1], mid = (prevX + x) / 2;
    return 'C' + mid + ' ' + prevY + ' ' + mid + ' ' + y + ' ' + x + ' ' + y;
  }).join(' ');
  return <svg className={s.spark} viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop stopColor="currentColor" stopOpacity=".19"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    <path d={path + " L100 42 L0 42Z"} fill={"url(#" + id + ")"}/><path d={path} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" fill="none"/>
  </svg>;
}
function change(now: number, previous: number) {
  if (!previous) return now ? "New" : "No change";
  const percent = Math.round((now - previous) / previous * 100);
  return percent ? Math.abs(percent) + "%" : "No change";
}
const count = (n: number) => n.toLocaleString("en-IN");
type Props = Pick<Awaited<ReturnType<typeof bookingSummary>>, "current" | "previous" | "sparks"> & { range: Range };

export function BookingMetrics({ range, current, previous, sparks }: Props) {
  return <div className={s.metrics}>{cards.map(({ key, label, icon: Icon, filter }) => {
      const diff = current[key] - previous[key];
      const Arrow = diff < 0 ? ArrowDown : ArrowUp;
      return <Link className={s.metric} data-kind={key} key={key} href={bookingListUrl({ ...range, ...filter })} aria-label={label + ", " + count(current[key]) + ". View bookings."}>
        <span className={s.metricIcon}><Icon size={25}/></span><div className={s.metricBody}>
          <span>{label}</span><strong>{count(current[key])}</strong>
          <small title={key === "upcoming" ? "Future airport pickups in the selected range" : count(previous[key]) + " in the preceding period"}>
            {key === "upcoming" ? "Awaiting pickup" : <>{diff !== 0 && <Arrow size={13}/>} {change(current[key], previous[key])}</>}
          </small></div>
        <Sparkline values={sparks.map(v => v[key])} id={"spark-" + key}/>
      </Link>;
    })}</div>;
}
