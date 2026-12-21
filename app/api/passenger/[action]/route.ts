import { after } from "next/server";
import { enqueue,deliver } from "@/lib/platform/email";
import { z } from "zod";
import {
  passenger,
  otp,
  logoutPassenger,
  identityRequired,
  otpConfigured,
  profile,
  profileInput,
  passengerHistory,
} from "@/lib/platform/passenger";
import { input, failure } from "@/lib/platform/http";
import {
  requireValue,
  transaction,
  now,
  limitRequests,
  audit,
} from "@/lib/platform/db";
type Context = { params: Promise<{ action: string }> };
export async function GET(req: Request, { params }: Context) {
  try {
    const { action } = await params,
      p = await passenger();
    if (action === "account")
      return Response.json(
        {
          account: p ? profile(p) : null,
          required: identityRequired(),
          configured: otpConfigured(),
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    requireValue(action === "history", "Unknown action.", 404);
    requireValue(p, "Sign in to see your rides.", 401);
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(100000)
      .parse(new URL(req.url).searchParams.get("page") || 1);
    return Response.json(
      await transaction((tx) =>
        passengerHistory(
          tx,
          String(p.id),
          page,
          new URL(req.url).searchParams.get("filter") || undefined,
        ),
      ),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request, { params }: Context) {
  try {
    const { action } = await params,
      body = await input(req);
    if (action === "request" || action === "verify") {
      await otp(
        action,
        body,
        req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown",
      );
      return Response.json({ ok: true });
    }
    if (action === "logout") {
      await logoutPassenger();
      return Response.json({ ok: true });
    }
    if (action === "enquiry") {
      await limitRequests(
        "support-" +
          (req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown"),
        8,
        15,
      );
      const v = z
          .object({
            name: z.string().trim().min(2).max(100),
            phone: z.string().regex(/^[+\d() -]{7,30}$/),
            email: z.union([z.literal(""), z.email().max(254)]),
            subject: z.string().trim().min(2).max(100),
            message: z.string().trim().min(3).max(2500),
          })
          .parse(body),
        id = crypto.randomUUID();
      await transaction((tx) =>
        tx.rows(
          "INSERT INTO support_cases(id,name,phone,email,topic,message,status,created_at) VALUES(?,?,?,?,?,?,'Open',?)",
          [id, v.name, v.phone, v.email, v.subject, v.message, now()],
        ),
      );
      return Response.json({ id }, { status: 201 });
    }
    if (action === "claim") {
      const p = await passenger();
      requireValue(p, "Verify your mobile to link a guest booking.", 401);
      const { id } = z
        .object({ id: z.string().trim().min(3).max(64) })
        .parse(body);
      await limitRequests("claim-" + p.id, 10, 15);
      await transaction(async (tx) => {
        const [b] = await tx.rows(
          "SELECT id,phone,passenger_id FROM bookings WHERE id=? AND hidden_at IS NULL" +
            tx.lock,
          [id],
        );
        const digits = String(b?.phone || "").replace(/\D/g, "");
        const normalized = digits.length === 10 ? "+91" + digits : "+" + digits;
        requireValue(
          b &&
            normalized === p.phone &&
            (!b.passenger_id || b.passenger_id === p.id),
          "No matching guest booking was found for this verified mobile.",
          404,
        );
        if (!b.passenger_id) {
          await tx.rows("UPDATE bookings SET passenger_id=? WHERE id=?", [
            p.id,
            id,
          ]);
          await audit(tx, String(p.id), "passenger.claim", id);
        }
      });
      return Response.json({ linked: true });
    }
    if (action === "cancellation-request") {
      const p = await passenger();
      requireValue(p, "Sign in to request cancellation.", 401);
      const { id, reason } = z
        .object({
          id: z.string().max(64),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(body);
      const reference = await transaction(async (tx) => {
        const [b] = await tx.rows(
          "SELECT id,name,phone,email,status FROM bookings WHERE id=? AND passenger_id=?" +
            tx.lock,
          [id, p.id],
        );
        requireValue(b, "Booking not found.", 404);
        requireValue(
          b.status === "Assigned" || b.status === "Confirmed",
          "This ride is already closed.",
          409,
        );
        const [old] = await tx.rows(
          "SELECT id FROM support_cases WHERE booking_id=? AND topic='Cancellation request' AND status<>'Resolved'",
          [id],
        );
        if (old) return old.id;
        const ticket = crypto.randomUUID();
        await tx.rows(
          "INSERT INTO support_cases(id,booking_id,name,phone,email,topic,message,status,created_at) VALUES(?,?,?,?,?,'Cancellation request',?,'Open',?)",
          [ticket, id, b.name, b.phone, b.email, reason, now()],
        );
        return ticket;
      });
      return Response.json({ reference });
    }
    requireValue(action === "profile", "Unknown action.", 404);
    const p = await passenger();
    requireValue(p, "Sign in to update your account.", 401);
    const v = profileInput.parse(body);
    const rows = await transaction(async tx => {
      const saved = await tx.rows(
        "UPDATE passengers SET name=?,email=?,preferences=?,locations=?,revision=revision+1 WHERE id=? AND revision=? AND status='Active' RETURNING *",
        [
          v.name,
          v.email,
          v.preferences ? JSON.stringify(v.preferences) : p.preferences,
          v.locations ? JSON.stringify(v.locations) : p.locations,
          p.id,
          v.revision,
        ],
      );
      if (saved[0]) {
        await audit(tx,String(p.id),"passenger.profile",String(p.id));
        if (!p.email) await enqueue(tx,"welcome","welcome:"+p.id,saved[0]);
      }
      return saved;
    });
    requireValue(rows[0], "Your profile changed. Refresh and try again.", 409);
    if (!p.email) after(()=>deliver(3).then(()=>{}));
    return Response.json({ account: profile(rows[0]) });
  } catch (e) {
    return failure(e);
  }
}
