import { authorize } from "@/lib/admin-auth";
import { exportBookingRecords } from "@/lib/booking-store";
import { readFilters } from "@/lib/operations-filters";
import { csvCell } from "@/lib/platform/csv";
import { failure } from "@/lib/platform/http";

export async function GET(request: Request) {
  try {
    const actor = await authorize("bookings","export");
    const filters = readFilters(Object.fromEntries(new URL(request.url).searchParams));
    const bookings = await exportBookingRecords(filters, actor.id);
    const rows = [
      ["Booking ID", "Passenger", "Mobile", "Email", "Pickup", "Drop", "Trip type", "Travel date", "Time (IST)", "Vehicle", "Estimated fare (INR)", "Status", "Driver", "Registration"],
      ...bookings.map(b => [b.id, b.name, b.phone, b.email, b.pickup, b.drop, b.tripType, b.date, b.time, b.vehicle, b.fare, b.status, b.driverName, b.vehicleRegistration]),
    ];
    return new Response("\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="airlane-bookings.csv"', "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return failure(error);
  }
}
