import { z } from "zod";
import { requireValue, type Tx } from "./db";
import { serviceNow } from "../operations-filters";

const status =
  "CASE WHEN b.status='Assigned' AND b.trip_started_at IS NOT NULL THEN 'In progress' ELSE b.status END AS status";
const groups = {
  bookings: ["b.date," + status + ",b.vehicle", "bookings b", ""],
  revenue: ["b.date,b.vehicle", "bookings b", " AND b.status='Completed'"],
  trips: ["b.date,b.trip_type," + status, "bookings b", ""],
  cancellations: [
    "b.date,b.trip_type",
    "bookings b",
    " AND b.status='Cancelled'",
  ],
  drivers: [
    "d.id AS driver_id,d.name",
    "booking_assignments a JOIN drivers d ON d.id=a.driver_id JOIN bookings b ON b.id=a.booking_id",
    "",
  ],
  vehicles: [
    "v.id AS vehicle_id,v.registration",
    "booking_assignments a JOIN vehicles v ON v.id=a.vehicle_id JOIN bookings b ON b.id=a.booking_id",
    "",
  ],
  passengers: [
    "b.passenger_id,COALESCE(p.name,'Guest passengers') AS name",
    "bookings b LEFT JOIN passengers p ON p.id=b.passenger_id",
    "",
  ],
  routes: ["b.pickup,b.drop_location", "bookings b", ""],
} as const;

export async function report(
  tx: Tx,
  params: URLSearchParams,
  exporting = false,
) {
  const today = serviceNow().date;
  const from = z.iso
    .date()
    .parse(params.get("from") || today.slice(0, 8) + "01");
  const to = z.iso.date().parse(params.get("to") || today);
  requireValue(from <= to, "End date must follow start date.");
  const kind = params.get("kind") || "bookings";
  requireValue(Object.hasOwn(groups, kind), "Unknown report.");
  const [columns, source, extra] = groups[kind as keyof typeof groups];
  const usage = kind === "drivers" || kind === "vehicles";
  const totals = usage
    ? "COUNT(*) AS assignments,COUNT(DISTINCT b.id) AS rides,COUNT(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM booking_events e WHERE e.booking_id=a.booking_id AND e.kind='completion' AND e.created_at=a.released_at) THEN b.id END) AS completed_trips, SUM(CASE WHEN a.released_at IS NULL THEN 1 ELSE 0 END) AS open_assignments"
    : "COUNT(*) AS rides,SUM(b.fare) AS quoted_inr,ROUND(AVG(b.fare),0) AS average_fare";
  const dimensions = kind === "bookings" || kind === "trips" ? "1,2,3" : "1,2";
  const where: string[] = [],
    values: string[] = [from, to];
  for (const [key, column] of [
    ["status", status.split(" AS status")[0]],
    ["vehicle", "b.vehicle"],
    ["trip", "b.trip_type"],
  ]) {
    const v = params.get(key);
    if (v) {
      where.push(column + "=?");
      values.push(v);
    }
  }
  const route = params.get("route")?.trim(),
    driver = params.get("driver")?.trim();
  if (route) {
    where.push("(LOWER(b.pickup) LIKE ? OR LOWER(b.drop_location) LIKE ?)");
    values.push(...Array(2).fill("%" + route.toLowerCase() + "%"));
  }
  if (driver) {
    where.push(
      usage && kind === "drivers"
        ? "(d.id=? OR LOWER(d.name) LIKE ?)"
        : "EXISTS (SELECT 1 FROM booking_assignments x JOIN drivers d ON d.id=x.driver_id WHERE x.booking_id=b.id AND (d.id=? OR LOWER(d.name) LIKE ?))",
    );
    values.push(driver, "%" + driver.toLowerCase() + "%");
  }
  const query =
    "SELECT " +
    columns +
    "," +
    totals +
    " FROM " +
    source +
    " WHERE b.date BETWEEN ? AND ?" +
    extra +
    where.map((clause) => " AND " + clause).join("") +
    " GROUP BY " +
    dimensions;
  const matching =
    " FROM " +
    source +
    " WHERE b.date BETWEEN ? AND ?" +
    extra +
    where.map((c) => " AND " + c).join("");
  const [summary] = await tx.rows(
    "SELECT COUNT(DISTINCT b.id) AS rides, COUNT(DISTINCT CASE WHEN b.status='Completed' THEN b.id END) AS completed,COUNT(DISTINCT CASE WHEN b.status='Cancelled' THEN b.id END) AS cancelled" +
      matching,
    values,
  );
  const trend = exporting
    ? []
    : await tx.rows(
        "SELECT b.date,COUNT(DISTINCT b.id) AS rides" +
          matching +
          " GROUP BY b.date ORDER BY b.date DESC LIMIT 14",
        values,
      );
  const [count] = await tx.rows(
    "SELECT COUNT(*) AS n FROM (" + query + ") grouped",
    values,
  );
  const total = Number(count.n);
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .parse(params.get("page") || 1);
  if (exporting)
    requireValue(
      total <= 50000,
      "Narrow the dates to export up to 50,000 rows.",
      422,
    );
  const rows = await tx.rows(
    query +
      (usage || kind === "routes" || kind === "passengers"
        ? " ORDER BY rides DESC," + dimensions
        : " ORDER BY 1 DESC,2" + (dimensions.endsWith("3") ? ",3" : "")) +
      (exporting ? "" : " LIMIT 30 OFFSET ?"),
    exporting ? values : [...values, (page - 1) * 30],
  );
  return {
    from,
    to,
    kind,
    rows,
    total,
    page,
    trend: trend.reverse(),
    metrics: [
      { label: "Bookings", value: Number(summary.rides) },
      { label: "Completed", value: Number(summary.completed) },
      { label: "Cancelled", value: Number(summary.cancelled) },
    ],
    generatedAt: new Date().toISOString(),
  };
}
