import { bookingView } from "@/lib/platform/booking-view";
import { passenger } from "@/lib/platform/passenger";
import {
  transaction,
  now,
  limitRequests,
  requireValue,
} from "@/lib/platform/db";
import { input, failure } from "@/lib/platform/http";
type Context = { params: Promise<{ id: string }> };
async function access(request: Request, c: Context, remove: boolean) {
  try {
    const { id } = await c.params;
    requireValue(id.length <= 64, "Booking not found.", 404);
    const p = await passenger(),
      body = await input(request);
    if (!p)
      await limitRequests(
        "lookup-" +
          (request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown"),
        20,
        15,
      );
    const digits = String(body?.phone || "").replace(/\D/g, ""),
      phone =
        digits.length === 12 && digits.startsWith("91")
          ? digits.slice(2)
          : digits;
    return await transaction(async (tx) => {
      const [b] = await tx.rows(
        "SELECT * FROM bookings WHERE id=? AND hidden_at IS NULL" +
          (remove ? tx.lock : ""),
        [id],
      );
      requireValue(
        b &&
          (b.passenger_id
            ? b.passenger_id === p?.id
            : /^[6-9]\d{9}$/.test(phone) &&
              String(b.phone).replace(/^\+91/, "") === phone),
        "Booking not found. Check your booking reference and mobile number.",
        404,
      );
      if (remove) {
        requireValue(
          b.status === "Completed" || b.status === "Cancelled",
          "Only closed bookings can be removed from your history.",
          409,
        );
        await tx.rows("UPDATE bookings SET hidden_at=? WHERE id=?", [
          now(),
          id,
        ]);
        return Response.json({ deleted: true });
      }
      return Response.json({ booking: bookingView(b) });
    });
  } catch (e) {
    return failure(e);
  }
}
export const POST = (r: Request, c: Context) => access(r, c, false);
export const DELETE = (r: Request, c: Context) => access(r, c, true);
