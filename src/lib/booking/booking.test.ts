import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { draftFromParams } from "../../components/booking/draft";
import { addCalendarDays, kolkataClock, scheduleError } from "./datetime";
import { normalizeIndianMobile, toWhatsappDigits } from "./phone";
import { createReference } from "./reference";
import { rateLimit, resetRateLimits } from "./rate-limit";
import { bookingRequestSchema } from "./schema";
import { submitBooking } from "./service";
import { assertTransition, canTransition } from "./status";
import { saveBooking } from "./store";
import type { BookingRecord } from "./types";

const clock = kolkataClock(new Date());
const travelDate = addCalendarDays(clock.date, 3);

function validRequest(overrides: Record<string, unknown> = {}) {
  return {
    tripType: "airport_pickup",
    pickup: "Kempegowda International Airport",
    dropoff: "Whitefield",
    travelDate,
    pickupTime: "09:30",
    flightNumber: "AI 503",
    adults: 2,
    children: 0,
    luggage: 1,
    oversizedLuggage: false,
    vehicleId: "sedan",
    fullName: "Asha Rao",
    mobile: "+91 98450 98450",
    whatsapp: "",
    email: "",
    specialRequests: "",
    consent: true,
    ...overrides,
  };
}

test("normalizes Indian mobile numbers", () => {
  assert.equal(normalizeIndianMobile("9845098450"), "9845098450");
  assert.equal(normalizeIndianMobile("+91 98450 98450"), "9845098450");
  assert.equal(normalizeIndianMobile("09845098450"), "9845098450");
  assert.equal(normalizeIndianMobile("12345"), null);
  assert.equal(normalizeIndianMobile("5845098450"), null);
  assert.equal(toWhatsappDigits("8074241025"), "918074241025");
  assert.equal(toWhatsappDigits("+91 80742 41025"), "918074241025");
  assert.notEqual(toWhatsappDigits("8074241025"), "919874241025");
});

test("rejects incomplete or inconsistent trips", () => {
  assert.equal(bookingRequestSchema.safeParse(validRequest()).success, true);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ dropoff: "Kempegowda International Airport" })).success, false);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ flightNumber: "" })).success, false);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ tripType: "airport_drop", flightNumber: "" })).success, true);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ mobile: "123" })).success, false);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ adults: 6, children: 0, vehicleId: "sedan" })).success, false);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ adults: 6, children: 0, vehicleId: "suv" })).success, true);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ travelDate: "2020-01-01" })).success, false);
  assert.equal(bookingRequestSchema.safeParse(validRequest({ consent: false })).success, false);
});

test("schedule helper blocks past dates", () => {
  assert.equal(scheduleError("2020-01-01", "10:00", new Date("2026-10-27T08:00:00Z")), "Travel date cannot be in the past.");
  assert.equal(scheduleError(travelDate, "09:30", new Date()), null);
});

test("booking references avoid ambiguous characters and stay unique", () => {
  const seen = new Set<string>();
  for (let index = 0; index < 500; index += 1) {
    const reference = createReference("AL");
    assert.match(reference, /^AL-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    assert.equal(seen.has(reference), false);
    seen.add(reference);
  }
});

test("status transitions follow the operational sequence", () => {
  assert.equal(canTransition("REQUEST_RECEIVED", "UNDER_REVIEW"), true);
  assert.equal(canTransition("REQUEST_RECEIVED", "DRIVER_ASSIGNED"), false);
  assert.equal(canTransition("PICKED_UP", "COMPLETED"), true);
  assert.equal(canTransition("COMPLETED", "CANCELLED"), false);
  assert.throws(() => assertTransition("CONFIRMED", "COMPLETED"));
});

test("store returns the original booking for the same submission key", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "airlane-"));
  const file = path.join(directory, "bookings.json");
  const record = bookingRecord("AL-TEST1234", "11111111-1111-4111-8111-111111111111");
  const first = await saveBooking(file, record);
  const second = await saveBooking(file, { ...record, id: "AL-OTHERKEY" });
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.record.id, "AL-TEST1234");
  await assert.rejects(saveBooking(file, { ...record, id: "AL-OTHERKEY", payloadFingerprint: "different" }), /different request/);
  await rm(directory, { recursive: true, force: true });
});

test("submitBooking does not confirm a request when Apps Script is not configured", async () => {
  delete process.env.GOOGLE_APPS_SCRIPT_URL;
  delete process.env.AIRLANE_BOOKING_SHARED_SECRET;
  delete process.env.OPS_WEBHOOK_URL;
  delete process.env.OPS_WEBHOOK_SECRET;
  const result = await submitBooking(validRequest(), "22222222-2222-4222-8222-222222222222");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 503);
    assert.match(result.error, /Nothing was confirmed/);
  }
});

test("submitBooking returns a reference only after Apps Script accepts the row", async () => {
  process.env.GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/test/exec";
  process.env.AIRLANE_BOOKING_SHARED_SECRET = "test-secret";
  delete process.env.OPS_WEBHOOK_URL;
  delete process.env.OPS_WEBHOOK_SECRET;
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (_input, init) => {
    calls += 1;
    const body = JSON.parse(String(init?.body));
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("authorization"), "Bearer test-secret");
    assert.equal(body.secret, "test-secret");
    assert.equal(body.booking.mobile, "9845098450");
    return new Response(JSON.stringify({ ok: true, id: body.booking.id, created: true }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const key = "44444444-4444-4444-8444-444444444444";
    const first = await submitBooking(validRequest(), key);
    const second = await submitBooking(validRequest(), key);
    assert.equal(calls, 1);
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (first.ok && second.ok) {
      assert.equal(first.created, true);
      assert.equal(second.created, false);
      assert.equal(first.record.id, second.record.id);
      assert.equal(first.record.status, "REQUEST_RECEIVED");
      assert.equal(first.record.fareNote, "Fare will be confirmed after reviewing your request.");
      assert.equal(first.record.adults, 2);
      assert.equal(first.record.passengers, 2);
      assert.match(first.record.id, /^AL-/);
    }
    const invalid = await submitBooking(validRequest({ pickup: "" }), "55555555-5555-4555-8555-555555555555");
    assert.equal(invalid.ok, false);
  } finally {
    globalThis.fetch = original;
    delete process.env.GOOGLE_APPS_SCRIPT_URL;
    delete process.env.AIRLANE_BOOKING_SHARED_SECRET;
  }
});

test("submitBooking does not confirm when the sheet rejects the row", async () => {
  process.env.GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/macros/s/test/exec";
  process.env.AIRLANE_BOOKING_SHARED_SECRET = "test-secret";
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ ok: false, error: "unauthorized" }), { status: 401 });
  try {
    const result = await submitBooking(validRequest(), "66666666-6666-4666-8666-666666666666");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Nothing was confirmed/);
  } finally {
    globalThis.fetch = original;
    delete process.env.GOOGLE_APPS_SCRIPT_URL;
    delete process.env.AIRLANE_BOOKING_SHARED_SECRET;
  }
});

test("submitBooking refuses a non-Google script URL without calling it", async () => {
  process.env.GOOGLE_APPS_SCRIPT_URL = "https://example.com/hook";
  process.env.AIRLANE_BOOKING_SHARED_SECRET = "test-secret";
  const original = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response("no");
  };
  try {
    const result = await submitBooking(validRequest(), "77777777-7777-4777-8777-777777777777");
    assert.equal(called, false);
    assert.equal(result.ok, false);
  } finally {
    globalThis.fetch = original;
    delete process.env.GOOGLE_APPS_SCRIPT_URL;
    delete process.env.AIRLANE_BOOKING_SHARED_SECRET;
  }
});

test("missing luggage query defaults to one bag and an explicit zero is kept", () => {
  const missing = draftFromParams(new URLSearchParams("trip=airport_pickup&passengers=2"));
  assert.equal(missing.luggage, 1);
  assert.equal(missing.adults, 2);

  const none = draftFromParams(new URLSearchParams("luggage=0"));
  assert.equal(none.luggage, 0);
});

test("rate limit blocks the next call inside the window", () => {
  resetRateLimits();
  assert.equal(rateLimit("test-ip", 2, 60_000, 1_000).ok, true);
  assert.equal(rateLimit("test-ip", 2, 60_000, 1_100).ok, true);
  const blocked = rateLimit("test-ip", 2, 60_000, 1_200);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.ok(blocked.retryAfterSeconds > 0);
});

function bookingRecord(id: string, idempotencyKey: string): BookingRecord {
  return {
    id,
    idempotencyKey,
    payloadFingerprint: "same",
    status: "REQUEST_RECEIVED",
    tripType: "airport_pickup",
    pickup: "Kempegowda International Airport",
    dropoff: "Whitefield",
    travelDate,
    pickupTime: "09:30",
    flightNumber: "AI503",
    adults: 2,
    children: 0,
    passengers: 2,
    luggage: 1,
    oversizedLuggage: false,
    vehicleId: "sedan",
    fullName: "Asha Rao",
    mobile: "9845098450",
    whatsapp: "9845098450",
    email: "",
    specialRequests: "",
    fareNote: "Fare will be confirmed after reviewing your request.",
    requestedFare: null,
    confirmedFare: null,
    driverName: null,
    driverPhone: null,
    vehicleRegistration: null,
    internalNotes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
