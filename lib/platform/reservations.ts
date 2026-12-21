import { randomInt } from "node:crypto";
import { transaction, requireValue, now,audit, type Row } from "./db";
import { fareBreakdown } from "./fare";
import { config } from "./operations";
import { bookingView } from "./booking-view";
import { enqueue } from "./email";
import type { BookingInput } from "../booking-schema";
export async function reserve(v: BookingInput, p: Row | null) {
  return transaction(async (tx) => {
    if (tx.lock)
      await tx.rows("SELECT pg_advisory_xact_lock(hashtext(?))", [
        v.idempotencyKey,
      ]);
    const [old] = await tx.rows(
      "SELECT * FROM bookings WHERE idempotency_key=?",
      [v.idempotencyKey],
    );
    if (old) {
      requireValue(
        old.passenger_id === (p?.id ?? null),
        "Booking reference is unavailable.",
        409,
      );
      return { booking: bookingView(old), duplicate: true };
    }
    if (p) {
      const [owner] = await tx.rows(
        "SELECT status FROM passengers WHERE id=?" + tx.lock,
        [p.id],
      );
      requireValue(
        owner?.status === "Active",
        "This passenger account is blocked.",
        403,
      );
    }
    if(v.coupon && tx.lock) await tx.rows("SELECT pg_advisory_xact_lock(hashtext(?))",["pricing"]);
    const cfg = await config(tx),
      allowed =
        cfg.airports.includes(v.airport) ||
        (v.airport === "Kempegowda International Airport (BLR)" &&
          cfg.airports.length > 0);
    requireValue(
      allowed,
      "This terminal is unavailable. Please choose another.",
    );
    requireValue(
      Date.parse(v.date + "T" + v.time + ":00+05:30") > Date.now()+cfg.cutoffMinutes*60000,
      cfg.cutoffMinutes?"Choose a pickup at least "+cfg.cutoffMinutes+" minutes from now.":"Choose a future pickup time.",
    );
    const stamp = now(),
      breakdown = fareBreakdown(
        cfg.prices[v.vehicle],
        cfg.rules[v.vehicle],
        cfg.routes,
        v,
      );
    if(v.stops?.length)requireValue(breakdown.extraStops,"Additional stops are unavailable for this fare.",409);
    if(v.coupon) requireValue(breakdown.coupon,"This coupon is unavailable for this vehicle or travel date.",409);
    const fare = breakdown.total;
    requireValue(
      v.expectedFare === undefined || v.expectedFare === fare,
      "Your fare estimate changed. Review the updated amount before confirming.",
      409,
    );
    const mobile = p?.phone ?? v.phone,
      name = p?.name ?? v.name,
      email = p?.email ?? v.email;
    requireValue(
      name && mobile && email,
      "Enter your name, mobile number and booking email before confirming.",
    );
    for (let i = 0; i < 5; i++) {
      const id =
        "ALN-" +
        new Date(Date.now() + 19800000)
          .toISOString()
          .slice(0, 10)
          .replaceAll("-", "") +
        "-" +
        randomInt(100000, 1000000);
      const [r] = await tx.rows(
        "INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,flight,name,phone,email,vehicle,fare,status,created_at,passenger_id,tax_percent,fare_breakdown) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Confirmed',?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING *",
        [
          id,
          v.idempotencyKey,
          v.tripType,
          v.airport,
          v.pickup,
          v.drop,
          v.date,
          v.time,
          v.flight,
          name,
          mobile,
          email,
          v.vehicle,
          fare,
          stamp,
          p?.id ?? null,
          cfg.taxPercent,
          JSON.stringify(breakdown),
        ],
      );
      if (!r) continue;
      if(breakdown.coupon && breakdown.rateId) await tx.rows("INSERT INTO fare_redemptions VALUES(?,?,?,?)",[id,breakdown.rateId,breakdown.coupon,breakdown.couponDiscount??0]);
      const event = crypto.randomUUID();
      await tx.rows("INSERT INTO booking_events VALUES(?,?,?,?,?,?,?)", [
        event,
        id,
        "confirmation",
        p?.id || "guest",
        "",
        1,
        stamp,
      ]);
      await audit(tx,String(p?.id || "guest"),"booking.create",id);
      await enqueue(tx, "confirmation", event, r);
      return { booking: bookingView(r), duplicate: false };
    }
    throw Error("Unable to allocate reference");
  });
}
