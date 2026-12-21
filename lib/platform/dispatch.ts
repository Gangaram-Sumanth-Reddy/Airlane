import { z } from "zod";
import { audit, now, requireValue, transaction, type Row, type Tx } from "./db";
import type { Actor } from "./modules";
import { enqueue } from "./email";
import type { EventKind } from "./templates";
import { bookingView } from "./booking-view";
export const command = z.object({
  booking: z.string().max(64),
  revision: z.coerce.number().int().positive(),
  action: z.enum([
    "assign",
    "start",
    "release",
    "cancel",
    "complete",
    "update",
  ]),
  date: z.iso.date().optional(),
  time: z
    .string()
    .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  location: z.string().trim().min(3).max(240).optional(),
  driver: z.string().max(80).optional(),
  vehicle: z.string().max(80).optional(),
  minutes: z.coerce.number().int().min(15).max(1440).optional(),
  reason: z.string().trim().max(500).default(""),
});
async function windowFor(tx: Tx, b: Row, minutes?: number) {
  const [setting] = await tx.rows(
    "SELECT value FROM settings WHERE id='reservation_minutes'",
  );
  const start = new Date(
    String(b.date).slice(0, 10) +
      "T" +
      String(b.time).slice(0, 5) +
      ":00+05:30",
  );
  return {
    start: start.toISOString(),
    end: new Date(
      +start + 60000 * (minutes ?? Number(setting?.value || 120)),
    ).toISOString(),
  };
}
export function onShift(d: Row, start: string, end: string) {
  const local = new Date(Date.parse(start) + 19800000);
  const clock = (s: string) =>
    Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const a = clock(String(d.shift_start)),
    b = clock(String(d.shift_end)),
    t = clock(local.toISOString().slice(11, 16));
  const length = (Date.parse(end) - Date.parse(start)) / 60000;
  return a === b || ((t - a + 1440) % 1440) + length <= (b - a + 1440) % 1440;
}
function eligibility(
  row: Row,
  type: "driver" | "vehicle",
  book: Row,
  start: string,
  end: string,
) {
  if (row.status !== "Active") return String(row.status);
  if (type === "vehicle") {
    const day = new Date(Date.parse(end) + 19800000).toISOString().slice(0, 10);
    if (row.insurance_expiry && String(row.insurance_expiry) < day)
      return "Insurance expired";
    if (row.permit_expiry && String(row.permit_expiry) < day)
      return "Permit expired";
    return row.category === book.vehicle ? "Available" : "Different category";
  }
  if (
    String(row.licence_expiry) <
    new Date(Date.parse(end) + 19800000).toISOString().slice(0, 10)
  )
    return "Licence expires before trip ends";
  return onShift(row, start, end) ? "Available" : "Outside shift";
}
export async function dispatchDetails(tx: Tx, id: string, minutes?: number) {
  const [booking] = await tx.rows(
    "SELECT id,name,phone,date,time,status,trip_started_at,revision,trip_type,pickup,drop_location,vehicle,driver_name,vehicle_registration,vehicle_details FROM bookings WHERE id=?",
    [id],
  );
  requireValue(booking, "Booking not found.", 404);
  const { start, end } = await windowFor(tx, booking, minutes);
  const assignments = await tx.rows(
    "SELECT * FROM booking_assignments WHERE booking_id=? ORDER BY assigned_at DESC",
    [id],
  );
  const blocked = await tx.rows(
    "SELECT driver_id,vehicle_id FROM booking_assignments WHERE released_at IS NULL AND booking_id<>? AND start_at<? AND end_at>?",
    [id, end, start],
  );
  async function options(
    type: "driver" | "vehicle",
  ): Promise<(Row & { availability: string })[]> {
    const rows = await tx.rows(
      type === "driver"
        ? "SELECT id,name,whatsapp,status,licence_expiry,shift_start,shift_end,vehicle_id FROM drivers WHERE status<>'Inactive' ORDER BY name,id"
        : "SELECT id,registration,model,category,status,insurance_expiry,permit_expiry FROM vehicles WHERE status<>'Inactive' ORDER BY registration,id",
    );
    return rows.map((r) => ({
      ...r,
      availability: blocked.some((b) => b[type + "_id"] === r.id)
        ? "Reserved"
        : eligibility(r, type, booking, start, end),
    }));
  }
  const events = await tx.rows(
    "SELECT kind,actor,reason,created_at,revision FROM booking_events WHERE booking_id=? ORDER BY revision DESC",
    [id],
  );
  const current = assignments.find((assignment) => !assignment.released_at);
  const messages = assignments.flatMap((a) => {
    const snap = JSON.parse(String(a.snapshot));
    const active = !a.released_at;
    if (
      (!active && a.released_at !== events[0]?.created_at) ||
      (!active &&
        !["reassignment", "release", "cancellation"].includes(
          String(events[0]?.kind),
        )) ||
      (!active && current?.driver_id === a.driver_id)
    )
      return [];
    const message =
      (active ? "Airport transfer assignment" : "Assignment cancelled") +
      " · " +
      id +
      "\n" +
      booking.date +
      " " +
      String(booking.time).slice(0, 5) +
      " IST\n" +
      booking.pickup +
      " → " +
      booking.drop_location +
      "\nVehicle " +
      snap.registration +
      (active
        ? "\nPassenger " + booking.name + " · " + booking.phone
        : "\nPlease do not collect this passenger.");
    return [
      {
        label: (active ? "Assignment for " : "Cancellation for ") + snap.name,
        href:
          "https://wa.me/" +
          String(snap.whatsapp).replace(/\D/g, "") +
          "?text=" +
          encodeURIComponent(message),
        message,
      },
    ];
  });
  return {
    booking,
    start,
    end,
    drivers: await options("driver"),
    vehicles: await options("vehicle"),
    assignments,
    events,
    messages,
  };
}
function auditBookingFields(row:Record<string,unknown>){
  return Object.fromEntries(["status","vehicle","date","time","trip_started_at","revision"].map(k=>[k,row[k]??null]));
}
export async function changeDispatch(actor: Actor, raw: unknown) {
  requireValue(
    actor.id !== "bootstrap",
    "Create a named staff account in Staff & Permissions and sign in with it to record dispatch decisions.",
    403,
  );
  const c = command.parse(raw);
  return transaction(async (tx) => {
    const [b] = await tx.rows("SELECT * FROM bookings WHERE id=?" + tx.lock, [
      c.booking,
    ]);
    requireValue(b, "Booking not found.", 404);
    requireValue(
      Number(b.revision) === c.revision,
      "This booking changed. Refresh and review it again.",
      409,
    );
    requireValue(
      ["Confirmed", "Assigned"].includes(String(b.status)),
      "This ride is closed.",
      409,
    );
    const [previous] = await tx.rows(
      "SELECT * FROM booking_assignments WHERE booking_id=? AND released_at IS NULL",
      [b.id],
    );
    if (b.trip_started_at)
      requireValue(
        c.action === "complete" || c.action === "cancel",
        "This trip is already in progress.",
        409,
      );
    if (c.action === "start") {
      requireValue(
        previous && b.status === "Assigned",
        "Assign a driver and vehicle before starting.",
        409,
      );
      // All starts lock the driver before the vehicle, matching assignment order.
      await tx.rows("SELECT id FROM drivers WHERE id=?" + tx.lock, [
        previous.driver_id,
      ]);
      await tx.rows("SELECT id FROM vehicles WHERE id=?" + tx.lock, [
        previous.vehicle_id,
      ]);
      const running = await tx.rows(
        "SELECT a.id FROM booking_assignments a JOIN bookings b ON b.id=a.booking_id WHERE a.released_at IS NULL AND a.booking_id<>? AND b.status='Assigned' AND b.trip_started_at IS NOT NULL AND (a.driver_id=? OR a.vehicle_id=?)",
        [b.id, previous.driver_id, previous.vehicle_id],
      );
      requireValue(
        !running.length,
        "Finish the active trip for this driver or vehicle before starting another.",
        409,
      );
      const stamp = now(),
        event = crypto.randomUUID();
      const [updated] = await tx.rows(
        "UPDATE bookings SET trip_started_at=?,revision=revision+1 WHERE id=? RETURNING *",
        [stamp, b.id],
      );
      await tx.rows("INSERT INTO booking_events VALUES(?,?,?,?,?,?,?)", [
        event,
        b.id,
        "trip.started",
        actor.id,
        c.reason,
        updated.revision,
        stamp,
      ]);
      const changeId=await audit(tx, actor.id, "trip.started", String(b.id), c.reason);
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)",[changeId,JSON.stringify(auditBookingFields(b)),JSON.stringify(auditBookingFields(updated))]);
      return { id: b.id, revision: updated.revision };
    }
    const hasDriver = !!(
      previous ||
      b.driver_name ||
      b.driver_phone ||
      b.vehicle_registration ||
      b.status === "Assigned"
    );
    if (c.action === "release")
      requireValue(hasDriver, "This booking has no assignment.", 409);
    if (c.action === "complete")
      requireValue(
        hasDriver,
        "Assign a driver before completing this ride.",
        409,
      );
    if (
      c.action === "cancel" ||
      c.action === "release" ||
      (c.action === "assign" && hasDriver)
    )
      requireValue(c.reason.length >= 3, "Give a reason for this change.");
    const stamp = now(),
      eventId = crypto.randomUUID();
    if (c.action === "update") {
      requireValue(
        !hasDriver,
        "Release the current assignment before changing its trip window.",
        409,
      );
      requireValue(
        c.date && c.time && c.location && c.reason.length >= 3,
        "Provide the date, pickup time, city address and reason.",
      );
      requireValue(
        Date.parse(c.date + "T" + c.time + ":00+05:30") > Date.now(),
        "Choose a future pickup.",
      );
      const cityColumn =
        b.trip_type === "Airport Pickup" ? "drop_location" : "pickup";
      const [updated] = await tx.rows(
        "UPDATE bookings SET date=?,time=?," +
          cityColumn +
          "=?,revision=revision+1 WHERE id=? RETURNING *",
        [c.date!, c.time!, c.location!, b.id],
      );
      const changes = JSON.stringify({
        before: [b.date, b.time, b[cityColumn]],
        after: [updated.date, updated.time, updated[cityColumn]],
        reason: c.reason,
      });
      await tx.rows("INSERT INTO booking_events VALUES(?,?,?,?,?,?,?)", [
        eventId,
        b.id,
        "update",
        actor.id,
        c.reason,
        updated.revision,
        stamp,
      ]);
      const changeId=await audit(tx, actor.id, "booking.update", String(b.id), changes);
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)",[changeId,JSON.stringify(auditBookingFields(b)),JSON.stringify(auditBookingFields(updated))]);
      await enqueue(tx, "update", eventId, updated);
      return { id: b.id, revision: updated.revision };
    }
    let status = "Confirmed",
      kind: EventKind = "release";
    let name = null,
      phone = null,
      registration = null,
      details = null;
    if (previous)
      await tx.rows(
        "UPDATE booking_assignments SET released_at=?,release_reason=? WHERE id=?",
        [stamp, c.reason || c.action, previous.id],
      );
    if (c.action === "assign") {
      requireValue(c.driver && c.vehicle, "Choose a driver and vehicle.");
      const [d] = await tx.rows("SELECT * FROM drivers WHERE id=?" + tx.lock, [
        c.driver!,
      ]);
      const [v] = await tx.rows("SELECT * FROM vehicles WHERE id=?" + tx.lock, [
        c.vehicle!,
      ]);
      requireValue(d && v, "Driver or vehicle is unavailable.", 409);
      requireValue(
        !previous ||
          previous.driver_id !== d.id ||
          previous.vehicle_id !== v.id,
        "Choose a different driver or vehicle.",
        409,
      );
      const { start, end } = await windowFor(tx, b, c.minutes);
      for (const [r, t] of [
        [d, "driver"],
        [v, "vehicle"],
      ] as const) {
        const reason = eligibility(r, t, b, start, end);
        requireValue(reason === "Available", reason, 409);
      }
      const overlap = await tx.rows(
        "SELECT id FROM booking_assignments WHERE released_at IS NULL AND (driver_id=? OR vehicle_id=?) AND start_at<? AND end_at>?",
        [d.id, v.id, end, start],
      );
      requireValue(
        !overlap.length,
        "Driver or vehicle already reserved during this window.",
        409,
      );
      name = d.name;
      phone = d.phone;
      registration = v.registration;
      details = v.model;
      const snap = JSON.stringify({
        name,
        phone,
        whatsapp: d.whatsapp,
        registration,
        model: v.model,
      });
      await tx.rows(
        "INSERT INTO booking_assignments(id,booking_id,driver_id,vehicle_id,start_at,end_at,assigned_by,assigned_at,snapshot) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          crypto.randomUUID(),
          b.id,
          d.id,
          v.id,
          start,
          end,
          actor.id,
          stamp,
          snap,
        ],
      );
      kind = hasDriver ? "reassignment" : "assignment";
      status = "Assigned";
    } else if (c.action === "cancel") {
      kind = "cancellation";
      status = "Cancelled";
    } else if (c.action === "complete") {
      kind = "update";
      status = "Completed";
      name = b.driver_name;
      phone = b.driver_phone;
      registration = b.vehicle_registration;
      details = b.vehicle_details;
    }
    const [updated] = await tx.rows(
      "UPDATE bookings SET status=?,driver_name=?,driver_phone=?,vehicle_registration=?,vehicle_details=?,revision=revision+1 WHERE id=? RETURNING *",
      [status, name, phone, registration, details, b.id],
    );
    const eventKind = c.action === "complete" ? "completion" : kind;
    await tx.rows("INSERT INTO booking_events VALUES(?,?,?,?,?,?,?)", [
      eventId,
      b.id,
      eventKind,
      actor.id,
      c.reason,
      updated.revision,
      stamp,
    ]);
    const changeId=await audit(tx, actor.id, eventKind, String(b.id), c.reason);
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)",[changeId,JSON.stringify(auditBookingFields(b)),JSON.stringify(auditBookingFields(updated))]);
    await enqueue(tx, kind, eventId, updated);
    return {
      id: b.id,
      revision: updated.revision,
      assignedBooking: c.action === "assign" ? bookingView(updated) : undefined,
    };
  });
}
