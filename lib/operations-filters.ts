import { bookingStatusSchema, tripTypes, vehicleTypes } from "./booking-schema";
import type { Booking } from "./booking-schema";

export const queues = ["All", "New", "Upcoming", "Confirmed", "In progress", "Unassigned", "Assigned", "Completed", "Cancelled"] as const;
export const sorts = ["Travel time ↑", "Travel time ↓", "Newest booking", "Oldest booking"] as const;
export type QueryParams = Record<string, string | string[] | undefined>;
type Queue = (typeof queues)[number];
type Sort = (typeof sorts)[number];

export type BookingFilters = {
  scope: "" | "all";
  from: string; to: string; pickup: string; drop: string; assignment: "" | "Assigned" | "Pending" | "Unassigned";
  q: string; date: string; status: Booking["status"] | ""; trip: Booking["tripType"] | "";
  vehicle: Booking["vehicle"] | ""; queue: Queue; sort: Sort; page: number;
};
export const pageSize = 20;
export const baseFilters: BookingFilters = {
  scope: "",
  from: "", to: "", pickup: "", drop: "", assignment: "",
  q: "", date: "", status: "", trip: "", vehicle: "", queue: "All", sort: "Travel time ↑", page: 1,
};

function option<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? value as T : fallback;
}
export function serviceDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(value + "T12:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : "";
}
export function serviceNow(now = new Date()) {
  const zone = { timeZone: "Asia/Kolkata" };
  return {
    date: new Intl.DateTimeFormat("en-CA", zone).format(now),
    time: new Intl.DateTimeFormat("en-GB", { ...zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now),
  };
}
export function plusDays(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function readFilters(query: QueryParams): BookingFilters {
  const page = Number(query.page);
  return {
    scope: query.scope === "all" && !query.from && !query.to && !query.date ? "all" : "",
    from: serviceDate(query.from), to: serviceDate(query.to),
    pickup: typeof query.pickup === "string" ? query.pickup.slice(0, 240) : "",
    drop: typeof query.drop === "string" ? query.drop.slice(0, 240) : "",
    assignment: option(query.assignment, ["Assigned", "Pending", "Unassigned"] as const, ""),
    q: typeof query.q === "string" ? query.q.trim().slice(0, 120) : "",
    date: serviceDate(query.date), status: option(query.status, bookingStatusSchema.options, ""),
    trip: option(query.trip, tripTypes, ""), vehicle: option(query.vehicle, vehicleTypes, ""),
    queue: option(query.queue, queues, "All"), sort: option(query.sort, sorts, "Travel time ↑"),
    page: Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page : 1,
  };
}
export function queryString(values: Partial<BookingFilters>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value && value !== baseFilters[key as keyof BookingFilters]) params.set(key, String(value));
  }
  const query = params.toString();
  return query ? "?" + query : "";
}
export const bookingListUrl = (values: Partial<BookingFilters> = {}) => "/admin/bookings" + queryString(values);

export function assignmentState(b: Pick<Booking, "driverName" | "driverPhone" | "vehicleRegistration">) {
  const fields = [b.driverName, b.driverPhone, b.vehicleRegistration];
  if (fields.every(Boolean)) return "Assigned";
  return fields.some(Boolean) ? "Incomplete" : "Unassigned";
}
export function formatDay(date: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "Asia/Kolkata" }).format(new Date(date + "T12:00:00Z"));
}
export function formatStamp(stamp: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(stamp));
}
export const fareText = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

export function stopName(address: string) {
  if (/kempegowda|bengaluru (international )?airport/i.test(address)) {
    const terminal = address.match(/\b(?:terminal\s*|T)([12])\b/i);
    return terminal ? "BLR Terminal " + terminal[1] : "Bengaluru Airport";
  }
  return address.split(",").map(part => part.trim()).find(part => part.length >= 4) || address;
}
