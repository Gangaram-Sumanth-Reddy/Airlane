import { z } from "zod";
import { authorize } from "@/lib/admin-auth";
import { recentBookings, topRoutes } from "@/lib/dashboard-lists";
import { requireValue, transaction } from "@/lib/platform/db";
import { failure } from "@/lib/platform/http";

const cursor = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bookings"), id: z.string().min(1).max(240),
    created: z.string().max(64).refine(value => Number.isFinite(Date.parse(value)), "Invalid booking timestamp."),
  }),
  z.object({
    kind: z.literal("routes"), rides: z.coerce.number().int().positive(),
    pickup: z.string().max(240), drop: z.string().max(240),
  }),
]);

export async function GET(request: Request) {
  try {
    await authorize("dashboard");
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const range = z.object({ from: z.iso.date(), to: z.iso.date() }).parse(query);
    const span = Date.parse(range.to) - Date.parse(range.from);
    requireValue(span >= 0 && span <= 365 * 86400000, "Select a range of up to 366 days.");
    const after = cursor.parse(query);
    const page = after.kind === "bookings"
      ? await transaction(tx => recentBookings(tx, range, after))
      : await transaction(tx => topRoutes(tx, range, after));
    return Response.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}
