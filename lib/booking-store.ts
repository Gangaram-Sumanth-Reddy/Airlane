import {
  pageSize,
  serviceNow,
  type BookingFilters,
} from "./operations-filters";
import { audit, requireValue, transaction, type Tx } from "./platform/db";
import { bookingView } from "./platform/booking-view";
export async function getBooking(id: string) {
  const [row] = await transaction((tx) =>
    tx.rows("SELECT * FROM bookings WHERE id=?", [id]),
  );
  return row ? bookingView(row) : null;
}
export async function recordNotification(
  bookingId: string,
  channel: string,
  status: string,
  attempt: number,
  error?: string,
) {
  await transaction((tx) =>
    tx.rows(
      "INSERT INTO notification_attempts(booking_id,channel,status,attempt,error,created_at) VALUES(?,?,?,?,?,?)",
      [
        bookingId,
        channel,
        status,
        attempt,
        error || null,
        new Date().toISOString(),
      ],
    ),
  );
}
const searchCols = ["id", "name", "phone", "email"];
const driverFields = ["driver_name", "driver_phone", "vehicle_registration"];
const present = driverFields.map(column => "COALESCE(" + column + ",'')<>''");
const assigned = present.join(" AND ");
export const activeRide = "status IN ('Confirmed','Assigned')";
export const assignmentBucket = "CASE WHEN " + assigned + " THEN 'Assigned' WHEN " +
  present.join(" OR ") + " THEN 'Pending' ELSE 'Unassigned' END";
export const futureRide = "(date>? OR (date=? AND time>=?)) AND trip_started_at IS NULL";
export function bookingConditions(f: BookingFilters, now: ReturnType<typeof serviceNow>) {
  const conditions: string[] = [],
    args: string[] = [];
  for (const [column, value] of Object.entries({
    date: f.date,
    status: f.status,
    pickup: f.pickup,
    drop_location: f.drop,
    trip_type: f.trip,
    vehicle: f.vehicle,
  })) {
    if (column === "status" && value === "In progress") {
      conditions.push("status='Assigned' AND trip_started_at IS NOT NULL");
    } else if (column === "status" && value === "Assigned") {
      conditions.push("status='Assigned' AND trip_started_at IS NULL");
    } else if (value) {
      conditions.push(column + "=?");
      args.push(value);
    }
  }
  if (f.from) { conditions.push("date>=?"); args.push(f.from); }
  if (f.to) { conditions.push("date<=?"); args.push(f.to); }
  if (f.assignment) {
    conditions.push(activeRide, "(" + assignmentBucket + ")=?");
    args.push(f.assignment);
  }
  if (f.q) {
    const literal =
      "%" + f.q.toLowerCase().replace(/[!%_]/g, (c) => "!" + c) + "%";
    conditions.push(
      "(" +
        searchCols
          .map((c) => "lower(" + c + ") LIKE ? ESCAPE '!'")
          .join(" OR ") +
        ")",
    );
    args.push(...searchCols.map(() => literal));
  }
  if (f.queue === "New") { conditions.push("created_at>=?"); args.push(new Date(now.date + "T00:00:00+05:30").toISOString()); }
  if (f.queue === "In progress") conditions.push("status='Assigned' AND trip_started_at IS NOT NULL");
  if (f.queue === "Confirmed") conditions.push("status='Confirmed'");
  if (["Upcoming", "Assigned", "Unassigned"].includes(f.queue))
    conditions.push("status IN ('Confirmed','Assigned')");
  if (f.queue === "Completed" || f.queue === "Cancelled") {
    conditions.push("status=?");
    args.push(f.queue);
  }
  if (f.queue === "Upcoming") {
    conditions.push(futureRide);
    args.push(now.date, now.date, now.time);
  }
  if (f.queue === "Assigned") conditions.push("(" + assigned + ")");
  if (f.queue === "Unassigned") conditions.push("NOT (" + assigned + ")");
  return { conditions, args };
}
async function search(tx: Tx, f: BookingFilters, limit: number, now: ReturnType<typeof serviceNow>) {
  const { conditions, args } = bookingConditions(f, now);
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  const dir =
    f.sort === "Travel time ↑" || f.sort === "Oldest booking"
      ? " ASC"
      : " DESC";
  const order = (
    f.sort.startsWith("Travel time")
      ? ["date", "time", "id"]
      : ["created_at", "id"]
  )
    .map((c) => c + dir)
    .join(",");
  const [count] = await tx.rows(
    "SELECT count(*) AS n FROM bookings" + where,
    args,
  );
  const rows = await tx.rows(
    "SELECT * FROM bookings" +
      where +
      " ORDER BY " +
      order +
      " LIMIT ? OFFSET ?",
    [...args, limit, (f.page - 1) * limit],
  );
  return { bookings: rows.map(bookingView), total: Number(count.n) };
}
export function searchOperationsBookings(
  f: BookingFilters,
  limit = pageSize,
  now = serviceNow(),
) {
  return transaction((tx) => search(tx, f, limit, now));
}
export function exportBookingRecords(filters: BookingFilters, staffId: string) {
  return transaction(async tx => {
    const { bookings, total } = await search(tx, { ...filters, page: 1 }, 25000, serviceNow());
    requireValue(total <= 25000, "Narrow your filters to export up to 25,000 bookings.", 422);
    await audit(tx, staffId, "bookings.export", "bookings", total + " booking records");
    return bookings;
  });
}

export const eventLabels: Record<string, string> = {
  confirmation: "Booking confirmed",
  assignment: "Driver assigned", reassignment: "Driver reassigned", release: "Assignment released",
  "trip.started": "Trip started", completion: "Ride completed",
  cancellation: "Booking cancelled", update: "Trip details updated",
};

export function bookingDetails(id: string) {
  return transaction(async tx => {
    const [row] = await tx.rows("SELECT * FROM bookings WHERE id=?", [id]);
    if (!row) return null;
    const booking = bookingView(row);
    const events = await tx.rows("SELECT kind,created_at FROM booking_events WHERE booking_id=? ORDER BY revision DESC LIMIT 5", [id]);
    const emails = await tx.rows("SELECT kind,created_at FROM notification_outbox WHERE booking_id=? ORDER BY created_at DESC,id LIMIT 5", [id]);
    const attempts = await tx.rows("SELECT channel,created_at FROM notification_attempts WHERE booking_id=? AND status='sent' ORDER BY created_at DESC,id DESC LIMIT 5", [id]);
    const timeline = [
      { label: "Booking created", at: booking.createdAt },
      ...events.map(e => ({ label: eventLabels[String(e.kind)] || String(e.kind), at: String(e.created_at) })),
      ...emails.map(e => ({ label: String(e.kind)[0].toUpperCase() + String(e.kind).slice(1) + " email recorded", at: String(e.created_at) })),
      ...attempts.map(e => ({ label: String(e.channel).includes("whatsapp") ? "WhatsApp accepted" : "Email accepted", at: String(e.created_at) })),
    ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-4);
    return { booking, revision: Number(row.revision), passengerId: row.passenger_id ? String(row.passenger_id) : null, timeline };
  });
}
export type BookingDetails = NonNullable<Awaited<ReturnType<typeof bookingDetails>>>;

export type Attempt = {
  id: number;
  channel: string;
  status: string;
  attempt: number;
  created_at: string;
};
export async function operationsAttempts(id: string): Promise<Attempt[]> {
  const rows = await transaction((tx) =>
    tx.rows(
      "SELECT id,channel,status,attempt,created_at FROM notification_attempts WHERE booking_id=? ORDER BY created_at DESC,id DESC LIMIT 100",
      [id],
    ),
  );
  return rows.map((r) => ({
    id: Number(r.id),
    channel: String(r.channel),
    status: String(r.status),
    attempt: Number(r.attempt),
    created_at: String(r.created_at),
  }));
}
