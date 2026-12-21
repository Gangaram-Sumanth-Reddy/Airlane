import { FARE_NOTE } from "./constants";
import { getServerEnv } from "../env";
import { appendBooking } from "../integrations/apps-script";
import { createBookingReference, createEnquiryReference } from "./reference";
import { normalizeIndianMobile } from "./phone";
import { getVehicle } from "./vehicles";
import {
  bookingRequestSchema,
  enquirySchema,
  fieldErrors,
  normalizeBooking,
  payloadFingerprint,
  type EnquiryInput,
  type NormalizedBooking,
} from "./schema";
import { saveEnquiry } from "./store";
import type { EnquiryRecord } from "./types";
import { notifyOperations } from "./webhook";

export type SubmitSuccess<T> = { ok: true; created: boolean; record: T };
export type SubmitFailure = {
  ok: false;
  status: number;
  error: string;
  fieldErrors?: Record<string, string[]>;
};

function publicBooking(record: NormalizedBooking & { id: string; createdAt: string }) {
  return {
    id: record.id,
    status: "REQUEST_RECEIVED" as const,
    tripType: record.tripType,
    pickup: record.pickup,
    dropoff: record.dropoff,
    travelDate: record.travelDate,
    pickupTime: record.pickupTime,
    flightNumber: record.flightNumber,
    adults: record.adults,
    children: record.children,
    passengers: record.passengers,
    luggage: record.luggage,
    oversizedLuggage: record.oversizedLuggage,
    vehicleId: record.vehicleId,
    fullName: record.fullName,
    mobile: record.mobile,
    whatsapp: record.whatsapp,
    email: record.email,
    specialRequests: record.specialRequests,
    fareNote: FARE_NOTE,
    createdAt: record.createdAt,
  };
}

export type PublicBooking = ReturnType<typeof publicBooking>;

const bookingJobs = new Map<string, { fingerprint: string; id: string; job?: Promise<SubmitSuccess<PublicBooking> | SubmitFailure> }>();

async function persistWithUniqueReference<T extends { id: string }>(
  createId: () => string,
  save: (id: string) => Promise<{ record: T; created: boolean }>,
): Promise<{ record: T; created: boolean }> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await save(createId());
    } catch (error) {
      if (error instanceof Error && error.name === "ReferenceCollision") continue;
      throw error;
    }
  }
  throw new Error("Could not allocate a unique reference.");
}

export async function submitBooking(input: unknown, idempotencyKey: string | null): Promise<SubmitSuccess<PublicBooking> | SubmitFailure> {
  if (!idempotencyKey || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return { ok: false, status: 400, error: "The submission could not be verified. Refresh the page and try again." };
  }

  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: 422,
      error: "Check the booking details and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const normalized = normalizeBooking(parsed.data);
  const fingerprint = payloadFingerprint(normalized);
  const existing = bookingJobs.get(idempotencyKey);
  if (existing && existing.fingerprint !== fingerprint) {
    return { ok: false, status: 409, error: "This page was already used for a different submission. Refresh and try again." };
  }
  if (existing?.job) {
    const result = await existing.job;
    return result.ok ? { ...result, created: false } : result;
  }

  const slot = existing ?? { fingerprint, id: createBookingReference() };
  bookingJobs.set(idempotencyKey, slot);

  const job = (async () => {
    await Promise.resolve();
    return sendBooking(slot, normalized, idempotencyKey);
  })();
  slot.job = job;
  void job.then((result) => {
    if (!result.ok) slot.job = undefined;
  });
  return job;
}

async function sendBooking(
  slot: { id: string },
  normalized: NormalizedBooking,
  idempotencyKey: string,
): Promise<SubmitSuccess<PublicBooking> | SubmitFailure> {
  const env = getServerEnv();
  const createdAt = new Date().toISOString();
  const vehicle = getVehicle(normalized.vehicleId);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const saved = await appendBooking(env, idempotencyKey, {
      ...normalized,
      id: slot.id,
      createdAt,
      vehicleName: vehicle?.name ?? normalized.vehicleId,
      status: "REQUEST_RECEIVED",
      confirmedFare: "",
      driverName: "",
      vehicleRegistration: "",
    });

    if (saved.ok) {
      return { ok: true, created: saved.created, record: publicBooking({ ...normalized, id: saved.id, createdAt }) };
    }
    if (saved.code === "reference_collision" && attempt < 3) {
      slot.id = createBookingReference();
      continue;
    }
    return { ok: false, status: saved.status, error: saved.error };
  }

  return { ok: false, status: 500, error: "We could not save this request. Nothing was confirmed. Please try again, or call Airlane." };
}

function enquiryPayload(input: EnquiryInput): Record<string, string | boolean> {
  if (input.kind === "contact") {
    return {
      fullName: input.fullName.trim().replace(/\s+/g, " "),
      phone: normalizeIndianMobile(input.phone) ?? "",
      email: input.email.trim().toLowerCase(),
      subject: input.subject,
      message: input.message.trim(),
      consent: true,
    };
  }

  return {
    companyName: input.companyName.trim(),
    contactPerson: input.contactPerson.trim().replace(/\s+/g, " "),
    phone: normalizeIndianMobile(input.phone) ?? "",
    email: input.email.trim().toLowerCase(),
    passengerCount: input.passengerCount.trim(),
    requirementType: input.requirementType,
    pickup: input.pickup.trim(),
    airport: input.airport.trim(),
    frequency: input.frequency.trim(),
    vehicleId: input.vehicleId,
    details: input.details.trim(),
    consent: true,
  };
}

export async function submitEnquiry(input: unknown, idempotencyKey: string | null): Promise<SubmitSuccess<{ id: string; createdAt: string }> | SubmitFailure> {
  if (!idempotencyKey || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return { ok: false, status: 400, error: "The submission could not be verified. Refresh the page and try again." };
  }

  const parsed = enquirySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: 422,
      error: "Check the form and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const payload = enquiryPayload(parsed.data);
  const fingerprint = payloadFingerprint({ kind: parsed.data.kind, payload });
  const env = getServerEnv();

  try {
    const saved = await persistWithUniqueReference(createEnquiryReference, (id) => {
      const record: EnquiryRecord = {
        id,
        idempotencyKey,
        payloadFingerprint: fingerprint,
        kind: parsed.data.kind,
        payload,
        createdAt: new Date().toISOString(),
      };
      return saveEnquiry(env.dataFile, record);
    });

    if (saved.created) {
      await notifyOperations(env, "enquiry.created", {
        id: saved.record.id,
        kind: saved.record.kind,
        createdAt: saved.record.createdAt,
        payload: saved.record.payload,
      });
    }

    return { ok: true, created: saved.created, record: { id: saved.record.id, createdAt: saved.record.createdAt } };
  } catch (error) {
    return storageFailure(error, "enquiry_save_failed", "We could not save your message. Please try again, or contact us by phone.");
  }
}

function storageFailure(error: unknown, event: string, fallback: string): SubmitFailure {
  if (error instanceof Error && error.name === "IdempotencyConflict") {
    return { ok: false, status: 409, error: "This page was already used for a different submission. Refresh and try again." };
  }
  if (error instanceof Error && error.message.startsWith("OPS_WEBHOOK")) {
    console.error(`${event} reason=webhook_config`);
    return { ok: false, status: 503, error: "Booking storage is not fully configured. Please contact us by phone." };
  }
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  console.error(`${event} name=${error instanceof Error ? error.name : "Error"} code=${code || "none"}`);
  if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
    return { ok: false, status: 503, error: "Booking storage is not available on this server. Please call us instead of relying on this form." };
  }
  return { ok: false, status: 500, error: fallback };
}
