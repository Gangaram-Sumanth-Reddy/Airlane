import { bookingView } from "./booking-view";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  transaction,audit,
  requireValue,
  limitRequests,
  now,
  type Row,
  type Tx,
} from "./db";
import { vehicleTypes } from "../booking-schema";
const phoneSchema = z.string().regex(/^\+91[6-9]\d{9}$/);
const tokenHash = (s: string) => createHash("sha256").update(s).digest("hex");
const key = "airlane_passenger",
  lifetime = 7 * 86400;
export const otpConfigured = () =>
  !!(
    process.env.SUPABASE_URL &&
    (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)
  );
export const identityRequired = () =>
  process.env.NODE_ENV === "production" ||
  process.env.AIRLANE_REQUIRE_PASSENGER_AUTH === "true" ||
  otpConfigured();
function provider() {
  requireValue(
    otpConfigured(),
    "Mobile verification is awaiting provider configuration.",
    503,
  );
  return createClient(
    process.env.SUPABASE_URL!,
    (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
export async function passenger() {
  const token = (await cookies()).get(key)?.value;
  if (!token) return null;
  const [p] = await transaction((tx) =>
    tx.rows(
      "SELECT p.* FROM passengers p JOIN passenger_sessions s ON s.passenger_id=p.id WHERE p.status='Active' AND s.token_hash=? AND s.expires_at>?",
      [tokenHash(token), now()],
    ),
  );
  return p || null;
}
export async function otp(action: string, raw: unknown, ip: string) {
  const data = z
    .object({
      phone: phoneSchema,
      code: z
        .string()
        .regex(/^\d{6,8}$/)
        .optional(),
    })
    .parse(raw);
  const client = provider();
  await limitRequests(
    "otp-ip-" + action + tokenHash(ip),
    action === "verify" ? 20 : 8,
    15,
  );
  await limitRequests(
    "otp-phone-" + action + tokenHash(data.phone),
    action === "verify" ? 8 : 4,
    15,
  );
  if (action === "request") {
    const r = await client.auth.signInWithOtp({ phone: data.phone });
    requireValue(
      !r.error,
      "Could not request a code. Please try again later.",
      429,
    );
    return;
  }
  requireValue(data.code, "Enter the code from the text message.");
  const { data: verified, error } = await client.auth.verifyOtp({
    phone: data.phone,
    token: data.code,
    type: "sms",
  });
  const u = verified.user;
  requireValue(
    !error &&
      u?.phone_confirmed_at &&
      "+" + u.phone?.replace(/^\+/, "") === data.phone,
    "That code is invalid or has expired.",
    401,
  );
  requireValue(u, "Verification failed.", 401);
  const token = randomBytes(32).toString("base64url");
  await transaction(async (tx) => {
    if (tx.lock) await tx.rows("SELECT pg_advisory_xact_lock(hashtext(?))", [data.phone]);
    let [account] = await tx.rows("SELECT id,status,phone FROM passengers WHERE auth_subject=?" + tx.lock, [u.id]);
    if (!account) {
      const [existing] = await tx.rows("SELECT id,auth_subject,status FROM passengers WHERE phone=?" + tx.lock, [data.phone]);
      if (existing) {
        requireValue(!existing.auth_subject, "This mobile number belongs to another verified account.", 409);
        await tx.rows("UPDATE passengers SET auth_subject=?,revision=revision+1 WHERE id=?", [u.id,existing.id]);
        account = existing;
      } else {
        [account] = await tx.rows("INSERT INTO passengers(id,auth_subject,phone,created_at) VALUES(?,?,?,?) RETURNING id,status", [u.id,u.id,data.phone,now()]);
        await audit(tx,u.id,"passenger.create",String(account.id));
      }
    } else if (account.phone !== data.phone) {
      await tx.rows("UPDATE passengers SET phone=?,revision=revision+1 WHERE id=?", [data.phone,account.id]);
    }
    requireValue(account?.status === "Active", "This account is blocked. Contact support.",403);
    await tx.rows("DELETE FROM passenger_sessions WHERE expires_at<=?", [
      now(),
    ]);
    await tx.rows("INSERT INTO passenger_sessions VALUES(?,?,?)", [
      tokenHash(token),
      account.id,
      new Date(Date.now() + lifetime * 1000).toISOString(),
    ]);
  });
  (await cookies()).set(key, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: lifetime,
  });
}
export async function logoutPassenger() {
  const jar = await cookies(),
    token = jar.get(key)?.value;
  if (token)
    await transaction((tx) =>
      tx.rows("DELETE FROM passenger_sessions WHERE token_hash=?", [
        tokenHash(token),
      ]),
    );
  jar.delete(key);
}
export const profileInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().max(254),
  preferences: z
    .object({
      vehicle: z.enum(vehicleTypes),
      passengers: z.coerce.number().int().min(1).max(12),
      luggage: z.coerce.number().int().min(0).max(12),
      bookingUpdates: z.boolean(),
      locationAccess: z.boolean(),
    })
    .optional(),
  locations: z
    .array(
      z.object({
        id: z.string().max(80),
        label: z.string().min(1).max(50),
        address: z.string().min(2).max(240),
      }),
    )
    .max(30)
    .optional(),
  revision: z.number().int().positive(),
});
export function profile(p: Row) {
  return {
    id: p.id,
    name: p.name,
    phone: p.phone,
    email: p.email,
    preferences: JSON.parse(String(p.preferences)),
    locations: JSON.parse(String(p.locations)),
    revision: p.revision,
  };
}
export async function passengerHistory(
  tx: Tx,
  id: string,
  page: number,
  filter?: string,
) {
  const byStatus: Record<string, string> = {
    upcoming: " AND status IN ('Assigned','Confirmed')",
    completed: " AND status='Completed'",
    cancelled: " AND status='Cancelled'",
  };
  if (filter)
    requireValue(Object.hasOwn(byStatus, filter), "Unknown booking filter.");
  const counts = { upcoming: 0, completed: 0, cancelled: 0 };
  for (const row of await tx.rows(
    "SELECT status,COUNT(*) AS n FROM bookings WHERE passenger_id=? AND hidden_at IS NULL GROUP BY status",
    [id],
  )) {
    const key =
      row.status === "Completed"
        ? "completed"
        : row.status === "Cancelled"
          ? "cancelled"
          : "upcoming";
    counts[key] += Number(row.n);
  }
  const rows = await tx.rows(
    "SELECT * FROM bookings WHERE passenger_id=? AND hidden_at IS NULL" +
      (filter ? byStatus[filter] : "") +
      " ORDER BY created_at DESC,id LIMIT 51 OFFSET ?",
    [id, (page - 1) * 50],
  );
  return {
    bookings: rows.slice(0, 50).map(bookingView),
    more: rows.length > 50,
    counts,
  };
}
