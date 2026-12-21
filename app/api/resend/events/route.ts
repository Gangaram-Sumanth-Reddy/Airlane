import { createHmac, timingSafeEqual } from "node:crypto";
import { transaction } from "@/lib/platform/db";
import { reconcile, lockReceipt } from "@/lib/platform/email";
import { failure } from "@/lib/platform/http";
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET,
    id = req.headers.get("svix-id"),
    time = req.headers.get("svix-timestamp"),
    sig = req.headers.get("svix-signature");
  if (
    !secret ||
    !id ||
    !time ||
    !sig ||
    !/^\d+$/.test(time) ||
    Math.abs(Date.now() / 1000 - Number(time)) > 300
  )
    return new Response(null, { status: 401 });
  const body = await req.text();
  const expected = createHmac(
    "sha256",
    Buffer.from(secret.replace(/^whsec_/, ""), "base64"),
  )
    .update([id, time, body].join("."))
    .digest();
  if (
    !sig.split(" ").some((s) => {
      if (!s.startsWith("v1,")) return false;
      const v = Buffer.from(s.slice(3), "base64");
      return v.length === expected.length && timingSafeEqual(v, expected);
    })
  )
    return new Response(null, { status: 401 });
  try {
    const event = JSON.parse(body);
    const status: Record<string, string> = {
      "email.delivered": "Delivered",
      "email.bounced": "Bounced",
      "email.complained": "Complaint",
      "email.failed": "Failed delivery",
    };
    const kind = status[event.type],
      providerId = event.data?.email_id;
    if (kind && typeof providerId === "string")
      await transaction(async (tx) => {
        await lockReceipt(tx, providerId);
        await tx.rows(
          "INSERT INTO delivery_receipts VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING",
          [id, providerId, kind, new Date(event.created_at).toISOString()],
        );
        await reconcile(tx, providerId);
      });
    return Response.json({ received: true });
  } catch (e) {
    return failure(e);
  }
}
