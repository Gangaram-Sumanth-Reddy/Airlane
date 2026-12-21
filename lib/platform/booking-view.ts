import type { Booking } from "../booking-schema";
import type { Row } from "./db";
export function bookingView(row: Row): Booking {
  return {
    id: String(row.id),
    tripType: row.trip_type as Booking["tripType"],
    airport: String(row.airport),
    pickup: String(row.pickup),
    drop: String(row.drop_location),
    date: String(row.date).slice(0, 10),
    time: String(row.time).slice(0, 5),
    flight: String(row.flight || ""),
    name: String(row.name),
    phone: String(row.phone),
    email: String(row.email || ""),
    vehicle: row.vehicle as Booking["vehicle"],
    fare: Number(row.fare),
    status:
      row.status === "Assigned" && row.trip_started_at
        ? "In progress"
        : (row.status as Booking["status"]),
    taxPercent: Number(row.tax_percent ?? 5),
    fareBreakdown: row.fare_breakdown
      ? JSON.parse(String(row.fare_breakdown))
      : undefined,
    createdAt: String(row.created_at),
    driverName: row.driver_name ? String(row.driver_name) : undefined,
    driverPhone: row.driver_phone ? String(row.driver_phone) : undefined,
    vehicleRegistration: row.vehicle_registration
      ? String(row.vehicle_registration)
      : undefined,
    vehicleDetails: row.vehicle_details
      ? String(row.vehicle_details)
      : undefined,
  };
}
