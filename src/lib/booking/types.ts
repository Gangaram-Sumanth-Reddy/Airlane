import type { FARE_NOTE } from "./constants";
import type { BookingStatus } from "./status";
import type { NormalizedBooking } from "./schema";

export type BookingRecord = NormalizedBooking & {
  id: string;
  idempotencyKey: string;
  payloadFingerprint: string;
  status: BookingStatus;
  fareNote: typeof FARE_NOTE;
  requestedFare: string | null;
  confirmedFare: string | null;
  driverName: string | null;
  driverPhone: string | null;
  vehicleRegistration: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EnquiryRecord = {
  id: string;
  idempotencyKey: string;
  payloadFingerprint: string;
  kind: "contact" | "corporate";
  payload: Record<string, string | boolean>;
  createdAt: string;
};

export type BookingStoreData = {
  bookings: BookingRecord[];
  enquiries: EnquiryRecord[];
};
