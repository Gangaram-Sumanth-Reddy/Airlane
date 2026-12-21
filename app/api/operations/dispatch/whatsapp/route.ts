import { authorize } from "@/lib/admin-auth";
import { transaction, now, requireValue, audit } from "@/lib/platform/db";
import { input, failure } from "@/lib/platform/http";
import { z } from "zod";
export async function POST(r: Request) {
  try {
    const actor = await authorize("dispatch"),
      { booking } = z
        .object({ booking: z.string().max(80) })
        .parse(await input(r));
    await transaction(async (tx) => {
      requireValue(
        (
          await tx.rows(
            "SELECT id FROM booking_assignments WHERE booking_id=? LIMIT 1",
            [booking],
          )
        ).length,
        "Assignment unavailable.",
        404,
      );
      await tx.rows("INSERT INTO whatsapp_launches VALUES(?,?,?,?)", [
        crypto.randomUUID(),
        booking,
        actor.id,
        now(),
      ]);
      await audit(tx, actor.id, "dispatch.whatsappOpened", booking);
    });
    return Response.json({ recorded: true });
  } catch (e) {
    return failure(e);
  }
}
