import { z } from "zod";
import { now, requireValue, transaction, type Row, type Tx } from "./db";
import {
  defaultTemplate,
  preview,
  emailHtml,
  type EventKind,
} from "./templates";

export async function enqueue(
  tx: Tx,
  kind: EventKind,
  eventId: string,
  b: Row,
  options: {
    template?: { subject: string; body: string; version: number };
    testRecipient?: string;
  } = {},
) {
  const [active] = options.template
    ? []
    : await tx.rows(
        "SELECT subject,body,version FROM notification_templates WHERE event=? AND active=1 AND event<>'custom'",
        [kind],
      );
  const template = options.template || active || defaultTemplate(kind);
  const [reply] = await tx.rows(
    "SELECT value FROM settings WHERE id='email_reply_to'",
  );
  const value = (key: string) => String(b[key] ?? "");
  const rendered = options.testRecipient
    ? preview(String(template.subject), String(template.body))
    : preview(String(template.subject), String(template.body), {
        passenger_name: value("name"),
        booking_id: value("id"),
        pickup_location: value("pickup"),
        drop_location: value("drop_location"),
        travel_date: value("date"),
        travel_time: value("time").slice(0, 5),
        driver_name: value("driver_name"),
        driver_phone: value("driver_phone"),
        vehicle_number: value("vehicle_registration"),
        vehicle_type: value("vehicle"),
      });
  const recipient = options.testRecipient || value("email"),
    stamp = now();
  await tx.rows(
    "INSERT INTO notification_outbox(id,event_id,booking_id,recipient,kind,template_version,subject,body,status,available_at,created_at,reply_to) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(event_id,recipient) DO NOTHING",
    [
      crypto.randomUUID(),
      eventId,
      options.testRecipient || kind === "welcome" ? null : value("id"),
      recipient,
      kind,
      Number(template.version),
      rendered.subject,
      rendered.body,
      recipient ? "Queued" : "No recipient",
      stamp,
      stamp,
      reply?.value || null,
    ],
  );
}
export async function deliver(limit = 10) {
  if (!process.env.RESEND_API_KEY || !process.env.AIRLANE_EMAIL_FROM)
    return { configured: false, processed: 0 };
  let processed = 0;
  for (; processed < limit; processed++) {
    const stamp = now(),
      lease = crypto.randomUUID();
    const job = await transaction(async (tx) => {
      const [row] = await tx.rows(
        "SELECT * FROM notification_outbox WHERE status IN ('Queued','Sending') AND available_at<=? ORDER BY created_at,id LIMIT 1" +
          (tx.lock ? " FOR UPDATE SKIP LOCKED" : ""),
        [stamp],
      );
      if (!row) return null;
      if (row.kind === "reminder" && row.booking_id) {
        const [booking] = await tx.rows(
          "SELECT date,time,status,trip_started_at FROM bookings WHERE id=?",
          [row.booking_id],
        );
        const slot = booking
          ? String(booking.date).slice(0, 10) +
            "T" +
            String(booking.time).slice(0, 5)
          : "";
        if (
          !booking ||
          !["Assigned", "Confirmed"].includes(String(booking.status)) ||
          booking.trip_started_at ||
          Date.parse(slot + ":00+05:30") <= Date.now() ||
          row.event_id !== "reminder:" + row.booking_id + ":" + slot
        ) {
          await tx.rows(
            "UPDATE notification_outbox SET status='Skipped',lease=NULL WHERE id=?",
            [row.id],
          );
          return { expired: true } as const;
        }
      }
      if (
        row.first_attempt &&
        Date.now() - Date.parse(String(row.first_attempt)) >= 23 * 3600000
      ) {
        await tx.rows(
          "UPDATE notification_outbox SET status='Review required',lease=NULL,last_error='Reconcile with Resend before retrying' WHERE id=?",
          [row.id],
        );
        return { expired: true } as const;
      }
      await tx.rows(
        "UPDATE notification_outbox SET status='Sending',attempts=attempts+1,first_attempt=COALESCE(first_attempt,?),lease=?,available_at=? WHERE id=?",
        [stamp, lease, new Date(Date.now() + 120000).toISOString(), row.id],
      );
      return { row } as const;
    });
    if (!job) break;
    if (!job.row) continue;
    const r = job.row,
      attempt = Number(r.attempts) + 1;
    let providerId: string | null = null,
      error = "",
      status = "Accepted";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Idempotency-Key": "airlane/" + r.id,
        },
        body: JSON.stringify({
          from: process.env.AIRLANE_EMAIL_FROM,
          to: [r.recipient],
          ...(r.reply_to ? { reply_to: r.reply_to } : {}),
          subject: r.subject,
          text: r.body,
          html: emailHtml(String(r.subject), String(r.body)),
        }),
      });
      if (!response.ok) throw Error("Resend HTTP " + response.status);
      providerId = z
        .string()
        .min(1)
        .parse((await response.json()).id);
    } catch (e) {
      status = attempt >= 5 ? "Failed" : "Queued";
      error =
        e instanceof Error && e.message.startsWith("Resend HTTP")
          ? e.message
          : "Email provider unavailable";
    }
    await transaction(async (tx) => {
      if (providerId) await lockReceipt(tx, providerId);
      const updated = await tx.rows(
        "UPDATE notification_outbox SET status=?,provider_id=?,last_error=?,lease=NULL,available_at=? WHERE id=? AND lease=? RETURNING id",
        [
          status,
          providerId,
          error,
          new Date(
            Date.now() + Math.min(60, 2 ** attempt) * 60000,
          ).toISOString(),
          r.id,
          lease,
        ],
      );
      if (updated.length) {
        await tx.rows("INSERT INTO delivery_attempts VALUES(?,?,?,?,?,?)", [
          crypto.randomUUID(),
          r.id,
          attempt,
          error ? "Failed" : "Accepted",
          error,
          now(),
        ]);
        if (providerId) await reconcile(tx, providerId);
      }
    });
  }
  return { configured: true, processed };
}
export async function reconcile(tx: Tx, providerId: string) {
  const [latest] = await tx.rows(
    "SELECT kind FROM delivery_receipts WHERE provider_id=? ORDER BY created_at DESC,id DESC LIMIT 1",
    [providerId],
  );
  if (latest)
    await tx.rows(
      "UPDATE notification_outbox SET status=? WHERE provider_id=?",
      [latest.kind, providerId],
    );
}

export async function lockReceipt(tx: Tx, providerId: string) {
  if (tx.lock)
    await tx.rows("SELECT pg_advisory_xact_lock(hashtext(?))", [
      "receipt-" + providerId,
    ]);
}

export async function queueReminders() {
  const localTime = (ms: number) =>
    new Date(ms + 19800000).toISOString().slice(0, 16);
  const start = localTime(Date.now()),
    end = localTime(Date.now() + 86400000);
  return transaction(async (tx) => {
    const slot =
      "CAST(b.date AS text) || 'T' || substr(CAST(b.time AS text),1,5)";
    const key = "'reminder:' || b.id || ':' || " + slot;
    const rides = await tx.rows(
      "SELECT b.*," +
        key +
        " AS reminder_key FROM bookings b WHERE b.status IN ('Confirmed','Assigned') AND b.trip_started_at IS NULL AND b.email<>'' AND " +
        slot +
        ">? AND " +
        slot +
        "<=? AND NOT EXISTS (SELECT 1 FROM notification_outbox n WHERE n.event_id=" +
        key +
        ") ORDER BY b.date,b.time,b.id LIMIT 100",
      [start, end],
    );
    for (const ride of rides)
      await enqueue(tx, "reminder", String(ride.reminder_key), ride);
    return rides.length;
  });
}
