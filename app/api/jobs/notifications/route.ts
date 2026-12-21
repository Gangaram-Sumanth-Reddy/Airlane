import { timingSafeEqual } from "node:crypto";
import { now, transaction } from "@/lib/platform/db";
import { failure } from "@/lib/platform/http";
import { deliver, queueReminders } from "@/lib/platform/email";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const a = Buffer.from(request.headers.get("authorization") || ""),
    b = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    secret.length < 24 ||
    a.length !== b.length ||
    !timingSafeEqual(a, b)
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const reminders = await queueReminders();
    const result = await deliver();
    await transaction((tx) =>
      tx.rows(
        "INSERT INTO settings(id,value) VALUES('last_worker_run',?) ON CONFLICT(id) DO UPDATE SET value=excluded.value",
        [now()],
      ),
    );
    return Response.json({ ...result, reminders });
  } catch (error) {
    return failure(error);
  }
}
export const POST = GET;

export const maxDuration = 120;
