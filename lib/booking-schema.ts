import { z } from "zod";

export const vehicleTypes = ["Hatchback", "Sedan", "SUV", "Tempo Traveller"] as const;
export const tripTypes = ["Airport Pickup", "Airport Drop"] as const;

export const bookingInputSchema = z.object({
  tripType: z.enum(tripTypes),
  airport: z.string().trim().min(3).max(160),
  pickup: z.string().trim().min(3).max(240),
  drop: z.string().trim().min(3).max(240),
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  flight: z.string().trim().max(30).optional().default(""),
  name: z.string().trim().min(2).max(100).optional().default("Guest passenger"),
  phone: z.union([z.literal(""), z.string().trim().regex(/^\+91[6-9]\d{9}$/)]).default(""),
  email: z.union([z.literal(""), z.email().trim().max(254)]).default(""),
  vehicle: z.enum(vehicleTypes),
  expectedFare: z.number().int().min(0).optional(),
  stops:z.array(z.string().trim().min(3).max(240)).max(3).optional(),
  coupon:z.string().trim().max(32).optional(),
  waitingBlocks: z.coerce.number().int().min(0).max(12).optional(),
  idempotencyKey: z.uuid(),
});

export const bookingStatusSchema = z.enum(["Confirmed", "Assigned", "In progress", "Completed", "Cancelled"]);

export const adminUpdateSchema = z.object({
  status: bookingStatusSchema.optional(),
  driverName: z.string().trim().max(100).optional(),
  driverPhone: z.string().trim().max(30).optional(),
  vehicleRegistration: z.string().trim().max(30).optional(),
  vehicleDetails: z.string().trim().max(100).optional(),
});

export type BookingInput = z.infer<typeof bookingInputSchema>;
export type Booking = Omit<BookingInput, "idempotencyKey"> & {
  id: string;
  fare: number;
  status: z.infer<typeof bookingStatusSchema>;
  createdAt: string;
  taxPercent?: number;
  fareBreakdown?: ReturnType<typeof import("./platform/fare").fareBreakdown>;
  driverName?: string;
  driverPhone?: string;
  vehicleRegistration?: string;
  vehicleDetails?: string;
};

function configuredPrice(key: string, fallback: number) {
  const value = process.env[key];
  const amount = value ? Number(value) : fallback;
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : fallback;
}

export const prices: Record<(typeof vehicleTypes)[number], number> = {
  Hatchback: configuredPrice("AIRLANE_PRICE_HATCHBACK_INR", 800),
  Sedan: configuredPrice("AIRLANE_PRICE_SEDAN_INR", 1100),
  SUV: configuredPrice("AIRLANE_PRICE_SUV_INR", 1600),
  "Tempo Traveller": configuredPrice("AIRLANE_PRICE_TEMPO_TRAVELLER_INR", 3200),
};

