import { recentBookings, topRoutes } from "./dashboard-lists";
import { activeRide, assignmentBucket, futureRide } from "./booking-store";
import { plusDays, serviceDate, serviceNow, type QueryParams } from "./operations-filters";
import { transaction, type Tx } from "./platform/db";

export type Range = { from: string; to: string };
export const trendWindows = [7, 30, 90] as const;
export type TrendWindow = (typeof trendWindows)[number];

function dayCount({ from, to }: Range) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
}
export function dashboardPeriod(query: QueryParams, today: string, defaultDays=7) {
  const day = serviceDate(query.date);
  const from = serviceDate(query.from) || day || today;
  const to = serviceDate(query.to) || day || plusDays(from, defaultDays-1);
  const range = { from, to };
  const trend = trendWindows.find(n => String(n) === query.trend) || 7;
  return { range, trend, valid: dayCount(range) > 0 && dayCount(range) <= 366 &&
    (!query.from || !!serviceDate(query.from)) && (!query.to || !!serviceDate(query.to)) };
}

type Counts = { total: number; completed: number; upcoming: number; cancelled: number; assigned: number; pending: number; unassigned: number };
const zero = (): Counts => ({ total: 0, completed: 0, upcoming: 0, cancelled: 0, assigned: 0, pending: 0, unassigned: 0 });

async function readSummary(tx: Tx, range: Range, trend: TrendWindow, clock: ReturnType<typeof serviceNow>) {
  const days = dayCount(range);
  const previousStart = plusDays(range.from, -days);
  const trendStart = plusDays(range.to, 1 - trend);
  const rows = await tx.rows(
    `SELECT date, COUNT(*) AS total,
     SUM(CASE WHEN status='Completed' THEN 1 ELSE 0 END) AS completed,
     SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END) AS cancelled,
     SUM(CASE WHEN trip_type='Airport Pickup' AND ${activeRide} AND ${futureRide} THEN 1 ELSE 0 END) AS upcoming,
     SUM(CASE WHEN coverage='Assigned' THEN 1 ELSE 0 END) AS assigned,
     SUM(CASE WHEN coverage='Pending' THEN 1 ELSE 0 END) AS pending,
     SUM(CASE WHEN coverage='Unassigned' THEN 1 ELSE 0 END) AS unassigned
     FROM (SELECT date,time,status,trip_type,trip_started_at,
     CASE WHEN ${activeRide} THEN ${assignmentBucket} END AS coverage
     FROM bookings WHERE date BETWEEN ? AND ?) days GROUP BY date`,
    [clock.date, clock.date, clock.time, previousStart < trendStart ? previousStart : trendStart, range.to]
  );
  const daily = new Map(rows.map(row => [String(row.date).slice(0, 10), row]));
  function sum(from: string, length: number) {
    const result = zero();
    for (let offset = 0; offset < length; offset++) {
      const row = daily.get(plusDays(from, offset));
      if (row) for (const key of Object.keys(result) as (keyof Counts)[]) result[key] += Number(row[key]);
    }
    return result;
  }
  function buckets(from: string, length: number, count: number) {
    return Array.from({ length: count }, (_, i) => {
      const start = Math.floor(i * length / count), end = Math.floor((i + 1) * length / count);
      const first = plusDays(from, start);
      return { from: first, to: plusDays(from, end - 1), ...sum(first, end - start) };
    });
  }
  return { current: sum(range.from, days), previous: sum(previousStart, days),
    sparks: buckets(range.from, days, Math.min(days, 15)),
    trend: buckets(trendStart, trend, trend === 7 ? 7 : 6) };
}

export function bookingSummary(range: Range, clock = serviceNow()) {
  return transaction(tx => readSummary(tx, range, 7, clock));
}

export function dashboardData(range: Range, trend: TrendWindow, clock = serviceNow()) {
  return transaction(async tx => ({
    ...await readSummary(tx, range, trend, clock),
    recent: await recentBookings(tx, range),
    routes: await topRoutes(tx, range),
  }));
}
