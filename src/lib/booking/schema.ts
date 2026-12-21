import { flattenError, z } from "zod";

import { scheduleError } from "./datetime";
import { normalizeIndianMobile } from "./phone";
import { getVehicle, type VehicleId } from "./vehicles";

export const tripTypes = ["airport_pickup", "airport_drop", "round_trip"] as const;
export type TripType = (typeof tripTypes)[number];

export const tripTypeLabels: Record<TripType, string> = {
  airport_pickup: "Airport Pickup",
  airport_drop: "Airport Drop",
  round_trip: "Round Trip",
};

const location = z
  .string({ error: "Enter a location." })
  .trim()
  .min(2, "Enter a location.")
  .max(120, "Use 120 characters or fewer.");

const optionalText = (max: number, tooLong: string) =>
  z.string({ error: "Use plain text for this field." }).trim().max(max, tooLong).optional().default("");

export const bookingRequestSchema = z
  .object({
    tripType: z.enum(tripTypes, { error: "Choose a trip type." }),
    pickup: location,
    dropoff: location,
    travelDate: z.string({ error: "Enter a travel date." }).trim(),
    pickupTime: z.string({ error: "Enter a pickup time." }).trim(),
    flightNumber: optionalText(12, "Flight number is too long."),
    adults: z.number({ error: "Enter the number of adults." }).int().min(1, "At least one adult is required.").max(6, "This request can include up to 6 passengers."),
    children: z.number({ error: "Enter the number of children." }).int().min(0, "Enter the number of children.").max(5, "This request can include up to 6 passengers.").optional().default(0),
    luggage: z.number({ error: "Enter the number of bags." }).int().min(0).max(8, "This request can include up to 8 bags."),
    oversizedLuggage: z.boolean({ error: "Say whether the luggage is oversized." }).optional().default(false),
    vehicleId: z.enum(["sedan", "suv", "premium"], { error: "Choose a vehicle category." }),
    fullName: z
      .string({ error: "Enter your full name." })
      .trim()
      .min(2, "Enter your full name.")
      .max(80, "Name is too long.")
      .regex(/^[\p{L}][\p{L} .'-]*$/u, "Enter a name using letters."),
    mobile: z.string({ error: "Enter a 10-digit mobile number." }).trim().min(10, "Enter a 10-digit mobile number.").max(16),
    whatsapp: optionalText(16, "WhatsApp number is too long."),
    email: optionalText(120, "Email is too long."),
    specialRequests: optionalText(500, "Keep special requests within 500 characters."),
    consent: z.literal(true, { error: "Consent is required before we can contact you about this request." }),
  })
  .superRefine((value, ctx) => {
    if (value.pickup.localeCompare(value.dropoff, undefined, { sensitivity: "accent" }) === 0) {
      ctx.addIssue({ code: "custom", path: ["dropoff"], message: "Pickup and drop locations need to be different." });
    }

    const timing = scheduleError(value.travelDate, value.pickupTime);
    if (timing) {
      const path = timing.toLowerCase().includes("time") ? "pickupTime" : "travelDate";
      ctx.addIssue({ code: "custom", path: [path], message: timing });
    }

    const flight = value.flightNumber.replace(/[\s-]/g, "").toUpperCase();
    if (value.tripType === "airport_pickup" && flight.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["flightNumber"],
        message: "Enter the flight number for an airport pickup.",
      });
    } else if (flight.length > 0 && !/^[A-Z0-9]{2,8}$/.test(flight)) {
      ctx.addIssue({
        code: "custom",
        path: ["flightNumber"],
        message: "Enter a flight number such as AI503 or 6E123.",
      });
    }

    if (!normalizeIndianMobile(value.mobile)) {
      ctx.addIssue({ code: "custom", path: ["mobile"], message: "Enter a valid 10-digit Indian mobile number." });
    }
    if (value.whatsapp.length > 0 && !normalizeIndianMobile(value.whatsapp)) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "Enter a valid WhatsApp number, or leave it blank." });
    }
    if (value.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email address, or leave it blank." });
    }

    const passengers = value.adults + value.children;
    if (passengers > 6) {
      ctx.addIssue({
        code: "custom",
        path: ["children"],
        message: "This request can include up to 6 passengers. For a larger group, contact Airlane.",
      });
    }

    const vehicle = getVehicle(value.vehicleId);
    if (!vehicle) {
      ctx.addIssue({ code: "custom", path: ["vehicleId"], message: "Choose a vehicle category." });
    } else if (passengers <= 6) {
      if (passengers > vehicle.passengers) {
        ctx.addIssue({
          code: "custom",
          path: ["vehicleId"],
          message: `${vehicle.name} seats up to ${vehicle.passengers} passengers.`,
        });
      }
      if (value.luggage > vehicle.luggage) {
        ctx.addIssue({
          code: "custom",
          path: ["vehicleId"],
          message: `${vehicle.name} is listed for up to ${vehicle.luggage} bags.`,
        });
      }
    }
  });

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export type NormalizedBooking = {
  tripType: TripType;
  pickup: string;
  dropoff: string;
  travelDate: string;
  pickupTime: string;
  flightNumber: string;
  adults: number;
  children: number;
  passengers: number;
  luggage: number;
  oversizedLuggage: boolean;
  vehicleId: VehicleId;
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  specialRequests: string;
};

export function normalizeBooking(input: BookingRequest): NormalizedBooking {
  const mobile = normalizeIndianMobile(input.mobile);
  const whatsappSource = input.whatsapp.trim() ? input.whatsapp : input.mobile;
  const whatsapp = normalizeIndianMobile(whatsappSource);
  if (!mobile || !whatsapp) throw new Error("Booking phone numbers failed normalization.");

  return {
    tripType: input.tripType,
    pickup: input.pickup.trim(),
    dropoff: input.dropoff.trim(),
    travelDate: input.travelDate,
    pickupTime: input.pickupTime,
    flightNumber: input.flightNumber.replace(/[\s-]/g, "").toUpperCase(),
    adults: input.adults,
    children: input.children,
    passengers: input.adults + input.children,
    luggage: input.luggage,
    oversizedLuggage: input.oversizedLuggage,
    vehicleId: input.vehicleId,
    fullName: input.fullName.trim().replace(/\s+/g, " "),
    mobile,
    whatsapp,
    email: input.email.trim().toLowerCase(),
    specialRequests: input.specialRequests.trim(),
  };
}

export const enquiryKinds = ["contact", "corporate"] as const;

export const contactSubjects = [
  "general",
  "airport_cab",
  "corporate",
  "existing_booking",
  "service_issue",
  "other",
] as const;

export const corporateRequirements = ["individual", "multiple", "advance", "recurring"] as const;

export const contactEnquirySchema = z
  .object({
    kind: z.literal("contact"),
    fullName: z.string().trim().min(2, "Enter your name.").max(80).regex(/^[\p{L}][\p{L} .'-]*$/u, "Enter a name using letters."),
    phone: z.string().trim().min(10).max(16),
    email: z.string().trim().max(120),
    subject: z.enum(contactSubjects, { error: "Choose an enquiry type." }),
    message: z.string().trim().min(10, "Add a short message.").max(1000, "Keep the message within 1,000 characters."),
    consent: z.literal(true, { error: "Consent is required before we can reply." }),
  })
  .superRefine((value, ctx) => {
    if (!normalizeIndianMobile(value.phone)) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a valid 10-digit Indian mobile number." });
    }
    if (value.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email address, or leave it blank." });
    }
  });

export const corporateEnquirySchema = z
  .object({
    kind: z.literal("corporate"),
    companyName: z.string().trim().min(2, "Enter the company name.").max(120),
    contactPerson: z.string().trim().min(2, "Enter a contact name.").max(80).regex(/^[\p{L}][\p{L} .'-]*$/u, "Enter a name using letters."),
    phone: z.string().trim().min(10).max(16),
    email: z.string().trim().min(5, "Enter a work email.").max(120),
    passengerCount: z.string().trim().min(1, "Enter the passenger count.").max(40),
    requirementType: z.enum(corporateRequirements, { error: "Choose a requirement type." }),
    pickup: z.string().trim().min(2, "Enter a pickup location.").max(160),
    airport: z.string().trim().min(2).max(160),
    frequency: z.string().trim().max(80),
    vehicleId: z.enum(["sedan", "suv", "premium", "not_sure"]),
    details: z.string().trim().max(1000),
    consent: z.literal(true, { error: "Consent is required before we can reply." }),
  })
  .superRefine((value, ctx) => {
    if (!normalizeIndianMobile(value.phone)) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a valid 10-digit Indian mobile number." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid work email." });
    }
  });

export const enquirySchema = z.discriminatedUnion("kind", [contactEnquirySchema, corporateEnquirySchema]);
export type EnquiryInput = z.infer<typeof enquirySchema>;

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const flat = flattenError(error);
  const fields: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flat.fieldErrors)) {
    if (!Array.isArray(messages)) continue;
    const text = messages.filter((message): message is string => typeof message === "string");
    if (text.length > 0) fields[key] = text;
  }
  return fields;
}

export function payloadFingerprint(value: unknown): string {
  return JSON.stringify(value);
}
