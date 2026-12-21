import type { Range } from "./dashboard";
import type { Tx } from "./platform/db";

const pageSize = 25;

export type CardPage<T> = { items: T[]; next: string | null };

function nextLink(kind: string, range: Range, cursor: Record<string, string>) {
  return "/api/admin/dashboard/lists?" + new URLSearchParams({ kind, ...range, ...cursor });
}

export async function recentBookings(tx: Tx, range: Range, after?: { created: string; id: string }) {
  const rows = await tx.rows(`
    SELECT id,name,pickup,drop_location,date,time,created_at,
      CASE WHEN status='Assigned' AND trip_started_at IS NOT NULL THEN 'In progress' ELSE status END AS status
    FROM bookings WHERE date BETWEEN ? AND ?
    ${after ? "AND (created_at, id) < (?, ?)" : ""}
    ORDER BY created_at DESC,id DESC LIMIT ?`,
    [range.from, range.to, ...(after ? [after.created, after.id] : []), pageSize + 1]);
  const last = rows[pageSize - 1];
  return {
    items: rows.slice(0, pageSize).map(row => ({
      id: String(row.id), name: String(row.name), pickup: String(row.pickup), drop: String(row.drop_location),
      date: String(row.date).slice(0, 10), time: String(row.time).slice(0, 5), status: String(row.status),
    })),
    next: rows.length > pageSize ? nextLink("bookings", range, { created: String(last.created_at), id: String(last.id) }) : null,
  };
}

export async function topRoutes(tx: Tx, range: Range, after?: { rides: number; pickup: string; drop: string }) {
  const rows = await tx.rows(`
    SELECT pickup,drop_location,COUNT(*) AS rides FROM bookings WHERE date BETWEEN ? AND ?
    GROUP BY pickup,drop_location
    ${after ? "HAVING COUNT(*) < ? OR (COUNT(*) = ? AND (pickup,drop_location) > (?,?))" : ""}
    ORDER BY rides DESC,pickup,drop_location LIMIT ?`,
    [range.from, range.to, ...(after ? [after.rides, after.rides, after.pickup, after.drop] : []), pageSize + 1]);
  const last = rows[pageSize - 1];
  return {
    items: rows.slice(0, pageSize).map(row => ({ pickup: String(row.pickup), drop: String(row.drop_location), rides: Number(row.rides) })),
    next: rows.length > pageSize ? nextLink("routes", range, { rides: String(last.rides), pickup: String(last.pickup), drop: String(last.drop_location) }) : null,
  };
}

export type RecentBooking = Awaited<ReturnType<typeof recentBookings>>["items"][number];
export type RankedRoute = Awaited<ReturnType<typeof topRoutes>>["items"][number];
