import { activeRide, assignmentBucket, bookingConditions, eventLabels, futureRide } from "../booking-store";
import { serviceNow } from "../operations-filters";
import type { DispatchFilters, DispatchView } from "../dispatch-filters";
import { bookingView } from "./booking-view";
import { transaction, type Cell, type Row } from "./db";
import { onShift } from "./dispatch";

export const dispatchPageSize = 15;
const activeTrip = "status='Assigned' AND trip_started_at IS NOT NULL";
const upcoming = activeRide + " AND " + futureRide;
const editable = activeRide + " AND trip_started_at IS NULL";
const assignedRide = "(" + assignmentBucket + ")='Assigned'";
const activityKinds = "('assignment','reassignment','release','trip.started','completion','cancellation','update')";

export async function dispatchBoard(filters: DispatchFilters, view: DispatchView, instant = new Date()) {
  const clock = serviceNow(instant);
  const now = instant.toISOString();
  const futureArgs = [clock.date, clock.date, clock.time];
  return transaction(async tx => {
    const { conditions, args } = bookingConditions(filters, clock);
    const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
    const filtered = "WITH filtered AS (SELECT * FROM bookings" + where + ")";
    const driverScope = filters.driver ? ` WHERE EXISTS (SELECT 1 FROM booking_assignments a
      WHERE a.booking_id=filtered.id AND a.driver_id=? AND (a.released_at IS NULL OR
        (filtered.status='Completed' AND a.id=(SELECT last_assignment.id FROM booking_assignments last_assignment
          WHERE last_assignment.booking_id=filtered.id ORDER BY last_assignment.assigned_at DESC,last_assignment.id DESC LIMIT 1))))
      OR (driver_phone=(SELECT phone FROM drivers WHERE id=?) AND NOT EXISTS
        (SELECT 1 FROM booking_assignments a WHERE a.booking_id=filtered.id))` : "";
    const query = (sql: string, extra: Cell[] = []) => tx.rows(filtered + ", matched AS (SELECT * FROM filtered" + driverScope + ") " + sql,
      [...args, ...(filters.driver ? [filters.driver,filters.driver] : []), ...extra]);
    const historyQuery = (sql: string, extra: Cell[] = []) => tx.rows(filtered + " " + sql, [...args, ...extra]);
    const epoch = (column: string) => tx.lock ? "EXTRACT(EPOCH FROM CAST(" + column + " AS timestamptz))" : "unixepoch(" + column + ")";
    const scheduled = "CAST(date AS text) || 'T' || CAST(time AS text) || '+05:30'";
    const [counts] = await query(`SELECT COUNT(*) AS total,
      COUNT(CASE WHEN ${upcoming} THEN 1 END) AS upcoming, COUNT(CASE WHEN ${activeTrip} THEN 1 END) AS active,
      COUNT(CASE WHEN ${activeRide} THEN 1 END) AS open,
      COUNT(CASE WHEN ${activeRide} AND ${assignedRide} THEN 1 END) AS covered,
      COUNT(CASE WHEN trip_type='Airport Pickup' AND trip_started_at IS NOT NULL THEN 1 END) AS started_pickups,
      COUNT(CASE WHEN trip_type='Airport Pickup' AND ${epoch("trip_started_at")} <= ${epoch(scheduled)} THEN 1 END) AS on_time
      FROM matched`, futureArgs);
    const history = " FROM booking_assignments a JOIN filtered b ON b.id=a.booking_id";
    const driverWhere = filters.driver ? " WHERE a.driver_id=?" : "";
    const driverArg = filters.driver ? [filters.driver] : [];
    const [assignmentStats] = await historyQuery(`SELECT COALESCE(SUM(n),0) AS total,
      AVG((${epoch("first_at")}-${epoch("created_at")})/60.0) AS minutes FROM
      (SELECT b.id, b.created_at, MIN(a.assigned_at) AS first_at, COUNT(*) AS n${history}${driverWhere} GROUP BY b.id,b.created_at) firsts`, driverArg);

    const roster = await tx.rows(`SELECT d.id,d.name,d.status,d.licence_expiry,d.shift_start,d.shift_end,
      v.model,v.registration,v.category,
      CASE WHEN EXISTS (SELECT 1 FROM booking_assignments a JOIN bookings b ON b.id=a.booking_id
        WHERE a.driver_id=d.id AND a.released_at IS NULL AND
        ((a.start_at<=? AND a.end_at>?) OR (b.status='Assigned' AND b.trip_started_at IS NOT NULL)))
        THEN 1 ELSE 0 END AS busy FROM drivers d LEFT JOIN vehicles v ON v.id=d.vehicle_id ORDER BY d.name,d.id`, [now, now]);
    const nextMinute = new Date(instant.getTime() + 60_000).toISOString();
    const available = roster.filter(d => d.status === "Active" && !Number(d.busy) && String(d.licence_expiry) >= clock.date &&
      onShift(d, now, nextMinute) && (!filters.driver || d.id === filters.driver) && (!filters.vehicle || d.category === filters.vehicle));
    const events = " FROM booking_events e JOIN matched b ON b.id=e.booking_id WHERE e.kind IN " + activityKinds;
    const eventSelect = "SELECT e.id,e.booking_id,e.kind,e.created_at" + events + " ORDER BY e.created_at DESC,e.id";
    const rideSelect = "SELECT * FROM matched";
    const travelOrder = " ORDER BY date,time,id";
    const hasAssignment = "(status='Assigned' OR (" + assignmentBucket + ")<>'Unassigned' OR EXISTS (SELECT 1 FROM booking_assignments a WHERE a.booking_id=matched.id AND a.released_at IS NULL))";
    const queries: Partial<Record<DispatchView, string>> = {
      all: "", upcoming, active: activeTrip, assign: editable + " AND NOT " + hasAssignment,
      reassign: editable + " AND " + hasAssignment, release: editable + " AND " + hasAssignment,
    };
    let listTotal = 0;
    let list: Row[] = [];
    if (view !== "board") {
      let listSql = "";
      let listArgs: Cell[] = [];
      if (view === "drivers") {
        listTotal = available.length;
      } else if (view === "assignments") {
        listTotal = Number(assignmentStats.total);
        listSql = "SELECT a.id,a.booking_id,a.assigned_at,a.released_at,a.snapshot,b.name AS passenger" + history + driverWhere + " ORDER BY a.assigned_at DESC,a.id";
        listArgs = driverArg;
      } else if (view === "activity") {
        listTotal = Number((await query("SELECT COUNT(*) AS n" + events))[0].n);
        listSql = eventSelect;
      } else {
        const predicate = queries[view];
        const clause = predicate ? " WHERE " + predicate : "";
        listArgs = view === "upcoming" ? futureArgs : [];
        listTotal = Number((await query("SELECT COUNT(*) AS n FROM matched" + clause, listArgs))[0].n);
        listSql = rideSelect + clause + travelOrder;
      }
      const page = Math.min(filters.page, Math.max(1, Math.ceil(listTotal / dispatchPageSize)));
      const offset = (page - 1) * dispatchPageSize;
      list = view === "drivers" ? available.slice(offset, offset + dispatchPageSize) :
        await (view === "assignments" ? historyQuery : query)(listSql + " LIMIT ? OFFSET ?", [...listArgs, dispatchPageSize, offset]);
    }
    const preview = view === "board";
    return {
      drivers: roster.map(d => ({ id: String(d.id), name: String(d.name) })),
      metrics: { drivers: available.length, active: Number(counts.active), upcoming: Number(counts.upcoming), assignments: Number(assignmentStats.total) },
      overview: { open: Number(counts.open), covered: Number(counts.covered), minutes: assignmentStats.minutes == null ? null : Math.round(Number(assignmentStats.minutes)),
        pickups: Number(counts.started_pickups), onTime: Number(counts.on_time) },
      upcoming: preview ? (await query(rideSelect + " WHERE " + upcoming + travelOrder + " LIMIT 6", futureArgs)).map(bookingView) : [],
      active: preview ? (await query(rideSelect + " WHERE " + activeTrip + " ORDER BY trip_started_at DESC,id LIMIT 4")).map(bookingView) : [],
      activity: preview ? await query(eventSelect + " LIMIT 3") : [],
      list, listTotal,
    };
  });
}
export function dispatchEventName(kind: Cell) {
  return eventLabels[String(kind)] || String(kind);
}
