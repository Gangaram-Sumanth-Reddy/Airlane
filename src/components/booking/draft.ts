import { fieldErrors, bookingRequestSchema, type TripType } from "@/lib/booking/schema";
import { getVehicle, type VehicleId } from "@/lib/booking/vehicles";
import { site } from "@/lib/site";

export type BookingDraft = {
  tripType: TripType;
  pickup: string;
  dropoff: string;
  travelDate: string;
  pickupTime: string;
  flightNumber: string;
  adults: number;
  children: number;
  luggage: number;
  oversizedLuggage: boolean;
  vehicleId: VehicleId | "";
  fullName: string;
  mobile: string;
  whatsapp: string;
  whatsappSame: boolean;
  email: string;
  specialRequests: string;
  consent: boolean;
};

export type BookingConfirmation = {
  id: string;
  status: string;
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
  fullName?: string;
  mobile?: string;
  whatsapp?: string;
  email?: string;
  specialRequests?: string;
  fareNote: string;
  createdAt: string;
};

export const draftStorageKey = "airlane-booking-draft";
export const confirmationStorageKey = "airlane-booking-confirmation";

export function createDraft(partial: Partial<BookingDraft> = {}): BookingDraft {
  return {
    tripType: "airport_pickup",
    pickup: site.airportName,
    dropoff: "",
    travelDate: "",
    pickupTime: "",
    flightNumber: "",
    adults: 1,
    children: 0,
    luggage: 1,
    oversizedLuggage: false,
    vehicleId: "",
    fullName: "",
    mobile: "",
    whatsapp: "",
    whatsappSame: true,
    email: "",
    specialRequests: "",
    consent: false,
    ...partial,
  };
}

export function draftFromParams(params: URLSearchParams): BookingDraft {
  const trip = params.get("trip");
  const tripType: TripType = trip === "airport_drop" || trip === "round_trip" ? trip : "airport_pickup";
  const vehicle = params.get("vehicle");
  const vehicleId: VehicleId | "" = vehicle === "sedan" || vehicle === "suv" || vehicle === "premium" ? vehicle : "";
  const adultsParam = params.get("adults") ?? params.get("passengers");
  const adults = Number(adultsParam);
  const children = Number(params.get("children"));
  const luggageParam = params.get("luggage");
  const luggage = luggageParam === null ? Number.NaN : Number(luggageParam);

  return createDraft({
    tripType,
    pickup: params.get("pickup") ?? (tripType === "airport_drop" ? "" : site.airportName),
    dropoff: params.get("dropoff") ?? (tripType === "airport_drop" ? site.airportName : ""),
    travelDate: params.get("date") ?? "",
    pickupTime: params.get("time") ?? "",
    adults: Number.isInteger(adults) && adults >= 1 && adults <= 6 ? adults : 1,
    children: Number.isInteger(children) && children >= 0 && children <= 5 ? children : 0,
    luggage: Number.isInteger(luggage) && luggage >= 0 && luggage <= 8 ? luggage : 1,
    vehicleId,
  });
}

export function applyTripType(draft: BookingDraft, tripType: TripType): BookingDraft {
  if (tripType === draft.tripType) return draft;
  const airport = site.airportName;
  if (tripType === "airport_drop" && draft.pickup === airport && draft.dropoff.trim() === "") {
    return { ...draft, tripType, pickup: "", dropoff: airport };
  }
  if (tripType === "airport_pickup" && draft.dropoff === airport && draft.pickup.trim() === "") {
    return { ...draft, tripType, pickup: airport, dropoff: "" };
  }
  if (tripType === "airport_pickup" && draft.pickup.trim() === "") return { ...draft, tripType, pickup: airport };
  if (tripType === "airport_drop" && draft.dropoff.trim() === "") return { ...draft, tripType, dropoff: airport };
  return { ...draft, tripType };
}

export function toBookingRequest(draft: BookingDraft) {
  return {
    tripType: draft.tripType,
    pickup: draft.pickup,
    dropoff: draft.dropoff,
    travelDate: draft.travelDate,
    pickupTime: draft.pickupTime,
    flightNumber: draft.flightNumber,
    adults: draft.adults,
    children: draft.children,
    luggage: draft.luggage,
    oversizedLuggage: draft.oversizedLuggage,
    vehicleId: draft.vehicleId,
    fullName: draft.fullName,
    mobile: draft.mobile,
    whatsapp: draft.whatsappSame ? "" : draft.whatsapp,
    email: draft.email,
    specialRequests: draft.specialRequests,
    consent: draft.consent,
  };
}

export function draftFromStored(stored: Partial<BookingDraft> & { passengers?: number }, base: BookingDraft): BookingDraft {
  const adults = typeof stored.adults === "number" ? stored.adults : typeof stored.passengers === "number" ? stored.passengers : base.adults;
  return createDraft({
    ...base,
    tripType: stored.tripType ?? base.tripType,
    pickup: stored.pickup ?? base.pickup,
    dropoff: stored.dropoff ?? base.dropoff,
    travelDate: stored.travelDate ?? base.travelDate,
    pickupTime: stored.pickupTime ?? base.pickupTime,
    flightNumber: stored.flightNumber ?? base.flightNumber,
    adults,
    children: typeof stored.children === "number" ? stored.children : base.children,
    luggage: typeof stored.luggage === "number" ? stored.luggage : base.luggage,
    oversizedLuggage: typeof stored.oversizedLuggage === "boolean" ? stored.oversizedLuggage : base.oversizedLuggage,
    vehicleId: stored.vehicleId ?? base.vehicleId,
    whatsappSame: stored.whatsappSame ?? base.whatsappSame,
  });
}

export function persistableDraft(draft: BookingDraft) {
  return {
    tripType: draft.tripType,
    pickup: draft.pickup,
    dropoff: draft.dropoff,
    travelDate: draft.travelDate,
    pickupTime: draft.pickupTime,
    flightNumber: draft.flightNumber,
    adults: draft.adults,
    children: draft.children,
    luggage: draft.luggage,
    oversizedLuggage: draft.oversizedLuggage,
    vehicleId: draft.vehicleId,
    whatsappSame: draft.whatsappSame,
  };
}

const tripFields = ["pickup", "dropoff", "travelDate", "pickupTime", "flightNumber"] as const;
const passengerFields = ["adults", "children", "luggage"] as const;
const customerFields = ["fullName", "mobile", "whatsapp", "email", "specialRequests", "consent"] as const;

function parsedErrors(draft: BookingDraft, filler: boolean) {
  const parsed = bookingRequestSchema.safeParse({
    ...toBookingRequest(draft),
    vehicleId: filler ? draft.vehicleId || "suv" : draft.vehicleId,
    fullName: filler ? draft.fullName.trim() || "Airlane Guest" : draft.fullName,
    mobile: filler ? draft.mobile.trim() || "9845098450" : draft.mobile,
    consent: filler ? true : draft.consent,
  });
  if (!parsed.success) return fieldErrors(parsed.error);
  return {};
}

export function tripErrors(draft: BookingDraft): Record<string, string> {
  return pick(parsedErrors(draft, true), tripFields);
}

export function passengerErrors(draft: BookingDraft): Record<string, string> {
  return pick(parsedErrors(draft, true), passengerFields);
}

export function vehicleErrors(draft: BookingDraft): Record<string, string> {
  if (!draft.vehicleId) return { vehicleId: "Choose a cab." };
  const vehicle = getVehicle(draft.vehicleId);
  if (!vehicle) return { vehicleId: "Choose a cab." };
  const passengers = draft.adults + draft.children;
  if (passengers > vehicle.passengers) return { vehicleId: `${vehicle.name} seats up to ${vehicle.passengers} passengers.` };
  if (draft.luggage > vehicle.luggage) return { vehicleId: `${vehicle.name} is listed for up to ${vehicle.luggage} bags.` };
  return {};
}

export function customerErrors(draft: BookingDraft): Record<string, string> {
  return pick(parsedErrors(draft, false), customerFields);
}

function pick(all: Record<string, string[]>, keys: readonly string[]) {
  const errors: Record<string, string> = {};
  for (const key of keys) {
    const message = all[key]?.[0];
    if (message) errors[key] = message;
  }
  return errors;
}

export function readStored<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The booking still lives in the sheet after a successful submit.
  }
}

export function clearStored(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore private-mode storage failures.
  }
}
