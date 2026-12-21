import { after } from "next/server";
import { bookingInputSchema, type Booking } from "@/lib/booking-schema";
import { reserve } from "@/lib/platform/reservations";
import { passenger, identityRequired } from "@/lib/platform/passenger";
import { limitRequests, requireValue } from "@/lib/platform/db";
import { input, failure } from "@/lib/platform/http";
import { deliver } from "@/lib/platform/email";
import { sendBookingNotifications } from "@/lib/notifications";
export async function POST(request: Request) {
  try {
    const body = await input(request);
    await limitRequests(
      "book-" +
        (request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown"),
      20,
      1,
    );
    const p = await passenger();
    requireValue(
      !identityRequired() || p,
      "Verify your mobile number before confirming your ride.",
      401,
    );
    const v = bookingInputSchema.parse(
      p ? { ...body, name: p.name, phone: p.phone, email: p.email } : body,
    );
    const result = await reserve(v, p);
    if (!result.duplicate)
      after(async () => {
        await Promise.allSettled([
          deliver(3),
          sendBookingNotifications(result.booking as Booking),
        ]);
      });
    return Response.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (e) {
    return failure(e);
  }
}
