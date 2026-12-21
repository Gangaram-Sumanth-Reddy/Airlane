import { clientAddress, rateLimit } from "@/lib/booking/rate-limit";
import { submitBooking } from "@/lib/booking/service";

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 20_000) {
    return Response.json({ ok: false, error: "The request is too large." }, { status: 413 });
  }

  const limit = rateLimit(`booking:${clientAddress(request)}`, 8, 10 * 60 * 1000);
  if (!limit.ok) {
    return Response.json(
      { ok: false, error: "Too many requests. Please wait a few minutes and try again." },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "The request could not be read." }, { status: 400 });
  }

  const result = await submitBooking(body, request.headers.get("idempotency-key"));
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error, fieldErrors: result.fieldErrors }, { status: result.status });
  }

  return Response.json({ ok: true, booking: result.record }, { status: result.created ? 201 : 200 });
}
