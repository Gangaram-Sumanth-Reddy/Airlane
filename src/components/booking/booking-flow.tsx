"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useForm } from "react-hook-form";
import { useSearchParams } from "next/navigation";

import {
  clearStored,
  confirmationStorageKey,
  customerErrors,
  draftFromParams,
  draftFromStored,
  draftStorageKey,
  passengerErrors,
  persistableDraft,
  readStored,
  toBookingRequest,
  tripErrors,
  vehicleErrors,
  writeStored,
  type BookingConfirmation,
  type BookingDraft,
} from "@/components/booking/draft";
import { DetailsStep } from "@/components/booking/details-step";
import { primaryButtonClass, StepProgress } from "@/components/booking/form-controls";
import { AppBar } from "@/components/site/app-bar";
import { PassengersStep } from "@/components/booking/passengers-step";
import { ReceivedStep } from "@/components/booking/received-step";
import { ReviewStep } from "@/components/booking/review-step";
import { TripStep } from "@/components/booking/trip-step";
import { VehicleStep } from "@/components/booking/vehicle-step";
import { formatDisplayDate, formatDisplayTime } from "@/lib/booking/datetime";
import { bookingRequestSchema, fieldErrors, tripTypeLabels, type TripType } from "@/lib/booking/schema";
import { getVehicle, type VehicleId } from "@/lib/booking/vehicles";
import { site } from "@/lib/site";

const titles = ["Trip details", "Passengers and luggage", "Choose a cab", "Your details", "Review your booking"] as const;

export function BookingFlow() {
  const params = useSearchParams();
  const query = params.toString();
  const prefilled = ["pickup", "dropoff", "trip", "vehicle", "date", "time", "passengers", "adults"].some((key) => params.has(key));
  const confirmationJson = useSyncExternalStore(emptySubscribe, confirmationSnapshot, emptySnapshot);
  const form = useForm<BookingDraft>({ defaultValues: draftFromParams(params) });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState<BookingConfirmation | null>(null);
  const [hideRestored, setHideRestored] = useState(false);
  const [seenQuery, setSeenQuery] = useState(query);
  const reduceMotion = useReducedMotion();
  const summaryId = useId();

  if (query !== seenQuery) {
    setSeenQuery(query);
    setStep(0);
    setErrors({});
    setFormError("");
    setSubmitted(null);
    setHideRestored(false);
    form.reset(draftFromParams(params));
  }

  const draft = form.watch();
  const restored = !prefilled && !hideRestored && confirmationJson ? readJson<BookingConfirmation>(confirmationJson) : null;
  const confirmation = submitted ?? restored;

  useEffect(() => {
    if (prefilled) return;
    const stored = readStored<Partial<BookingDraft> & { passengers?: number }>(draftStorageKey);
    if (!stored) return;
    const next = draftFromStored(stored, form.getValues());
    form.reset(next);
    writeStored(draftStorageKey, persistableDraft(next));
  }, [form, prefilled]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/incompatible-library -- RHF watch cannot be memoized by the React Compiler.
    const subscription = form.watch((value) => {
      writeStored(draftStorageKey, persistableDraft(value as BookingDraft));
    });
    return () => subscription.unsubscribe();
  }, [form]);

  useEffect(() => {
    const first = Object.keys(errors)[0];
    if (!first) return;
    document.getElementById(first)?.focus();
  }, [errors]);

  function fail(next: Record<string, string>) {
    setErrors(next);
    setFormError(Object.values(next)[0] ?? "Check this step.");
  }

  function continueFrom(index: number) {
    const draft = form.getValues();
    const next = index === 0 ? tripErrors(draft) : index === 1 ? passengerErrors(draft) : index === 2 ? vehicleErrors(draft) : customerErrors(draft);
    if (Object.keys(next).length > 0) {
      fail(next);
      return;
    }
    setErrors({});
    setFormError("");
    if (index === 1 && draft.vehicleId) {
      const vehicle = getVehicle(draft.vehicleId);
      const passengers = draft.adults + draft.children;
      if (!vehicle || passengers > vehicle.passengers || draft.luggage > vehicle.luggage) {
        form.setValue("vehicleId", "");
      }
    }
    setStep(index + 1);
  }

  async function submit() {
    const draft = form.getValues();
    const parsed = bookingRequestSchema.safeParse(toBookingRequest({ ...draft, consent: draft.consent === true }));
    if (!parsed.success) {
      const flat = flatten(fieldErrors(parsed.error));
      fail(flat);
      setStep(stepFor(flat));
      return;
    }

    setPending(true);
    setFormError("");
    const fingerprint = JSON.stringify(parsed.data);
    const key = idempotencyKey(fingerprint);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": key },
        body: JSON.stringify(parsed.data),
        signal: controller.signal,
      });
        const payload = (await response.json()) as {
          ok?: boolean;
          error?: string;
          fieldErrors?: Record<string, string[]>;
          booking?: Parameters<typeof toConfirmation>[0];
        };
      if (!response.ok || !payload.ok || !payload.booking) {
        const flat = flatten(payload.fieldErrors ?? {});
        if (Object.keys(flat).length > 0) {
          fail(flat);
          setStep(stepFor(flat));
        }
        setFormError(payload.error || "We could not save this request. Nothing was confirmed.");
        return;
      }

      const booking = toConfirmation(payload.booking);
      setSubmitted(booking);
      writeStored(confirmationStorageKey, publicConfirmation(booking));
      clearStored(draftStorageKey);
      idempotency.key = "";
      idempotency.fingerprint = "";
      form.reset(draftFromParams(new URLSearchParams()));
    } catch {
      setFormError("We could not reach Airlane. Nothing was confirmed. Check your connection and try again.");
    } finally {
      window.clearTimeout(timer);
      setPending(false);
    }
  }

  function resetRequest() {
    setSubmitted(null);
    setHideRestored(true);
    setStep(0);
    setErrors({});
    setFormError("");
    clearStored(confirmationStorageKey);
    clearStored(draftStorageKey);
    form.reset(draftFromParams(new URLSearchParams()));
  }

  if (confirmation) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 lg:px-6 lg:py-8">
        <AppBar title="Request received" backHref="/" />
        <ReceivedStep booking={confirmation} onReset={resetRequest} />
      </div>
    );
  }

  const continueLabel = step === 4 ? "Submit Booking Request" : "Continue";

  return (
    <div className="mx-auto grid w-full max-w-5xl lg:grid-cols-[minmax(0,32rem)_18rem] lg:items-start lg:gap-10 lg:px-8 lg:py-8">
      <div className="flex min-h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom))] min-w-0 flex-col px-4 lg:min-h-0 lg:px-0">
      <AppBar
        title={titles[step]}
        backHref={step === 0 ? "/" : undefined}
        onBack={
          step > 0
            ? () => {
                setErrors({});
                setFormError("");
                setStep((current) => Math.max(0, current - 1));
              }
            : undefined
        }
      />
      <StepProgress step={step} />
      {formError ? (
        <p id={summaryId} className="mt-3 rounded-xl border border-destructive/30 bg-white px-3 py-3 text-sm text-destructive" role="alert">
          {formError}
        </p>
      ) : null}
      <form
        className="mt-5 flex flex-1 flex-col"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          if (step < 4) continueFrom(step);
          else void submit();
        }}
      >
        <motion.div
          key={step}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2 }}
        >
          {step === 0 ? <TripStep form={form} errors={errors} /> : null}
          {step === 1 ? <PassengersStep form={form} errors={errors} /> : null}
          {step === 2 ? <VehicleStep form={form} errors={errors} /> : null}
          {step === 3 ? <DetailsStep form={form} errors={errors} /> : null}
          {step === 4 ? <ReviewStep form={form} onEdit={setStep} /> : null}
        </motion.div>
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-auto border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:static lg:mx-0 lg:mt-5 lg:border-0 lg:bg-transparent lg:px-0">
          <button type="submit" className={primaryButtonClass} disabled={pending}>
            {pending ? "Sending your request…" : continueLabel}
          </button>
        </div>
      </form>
      </div>
      <BookingSummary draft={draft} />
    </div>
  );
}

function BookingSummary({ draft }: { draft: BookingDraft }) {
  const vehicle = getVehicle(draft.vehicleId);
  const rows = [
    ["Trip", tripTypeLabels[draft.tripType]],
    ["Pickup", draft.pickup || "Not added"],
    ["Drop", draft.dropoff || "Not added"],
    ["When", draft.travelDate && draft.pickupTime ? `${formatDisplayDate(draft.travelDate)} · ${formatDisplayTime(draft.pickupTime)}` : "Not added"],
    ["People", `${draft.adults + draft.children} ${draft.adults + draft.children === 1 ? "passenger" : "passengers"} · ${draft.luggage} ${draft.luggage === 1 ? "bag" : "bags"}`],
    ["Cab", vehicle?.name || "Not chosen"],
  ] as const;

  return (
    <aside className="sticky top-24 hidden h-fit rounded-2xl border border-border bg-white p-5 lg:block">
      <h2 className="text-sm font-semibold">This request</h2>
      <dl className="mt-4 grid gap-3">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt className="text-xs font-medium text-muted-foreground">{term}</dt>
            <dd className="mt-0.5 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">{site.fareNote}</p>
    </aside>
  );
}

function toConfirmation(booking: {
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
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  specialRequests: string;
  fareNote: string;
  createdAt: string;
}): BookingConfirmation {
  return {
    id: booking.id,
    status: booking.status,
    tripType: booking.tripType,
    pickup: booking.pickup,
    dropoff: booking.dropoff,
    travelDate: booking.travelDate,
    pickupTime: booking.pickupTime,
    flightNumber: booking.flightNumber,
    adults: booking.adults,
    children: booking.children,
    passengers: booking.passengers,
    luggage: booking.luggage,
    oversizedLuggage: booking.oversizedLuggage,
    vehicleId: booking.vehicleId,
    fullName: booking.fullName,
    mobile: booking.mobile,
    whatsapp: booking.whatsapp,
    email: booking.email,
    specialRequests: booking.specialRequests,
    fareNote: booking.fareNote,
    createdAt: booking.createdAt,
  };
}

function publicConfirmation(booking: BookingConfirmation): BookingConfirmation {
  return {
    id: booking.id,
    status: booking.status,
    tripType: booking.tripType,
    pickup: booking.pickup,
    dropoff: booking.dropoff,
    travelDate: booking.travelDate,
    pickupTime: booking.pickupTime,
    flightNumber: booking.flightNumber,
    adults: booking.adults,
    children: booking.children,
    passengers: booking.passengers,
    luggage: booking.luggage,
    oversizedLuggage: booking.oversizedLuggage,
    vehicleId: booking.vehicleId,
    fareNote: booking.fareNote,
    createdAt: booking.createdAt,
  };
}

function flatten(errors: Record<string, string[]>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, messages] of Object.entries(errors)) {
    if (messages?.[0]) next[key] = messages[0];
  }
  return next;
}

function stepFor(errors: Record<string, string>) {
  const fields = Object.keys(errors);
  if (fields.some((field) => ["fullName", "mobile", "whatsapp", "email", "specialRequests", "consent"].includes(field))) return 3;
  if (fields.includes("vehicleId")) return 2;
  if (fields.some((field) => ["adults", "children", "luggage"].includes(field))) return 1;
  return 0;
}

const idempotency = { key: "", fingerprint: "" };

function idempotencyKey(fingerprint: string) {
  if (idempotency.fingerprint !== fingerprint || !idempotency.key) {
    idempotency.key = crypto.randomUUID();
    idempotency.fingerprint = fingerprint;
  }
  return idempotency.key;
}

function emptySubscribe() {
  return () => undefined;
}

function emptySnapshot() {
  return "";
}

function confirmationSnapshot() {
  try {
    return sessionStorage.getItem(confirmationStorageKey) ?? "";
  } catch {
    return "";
  }
}

function readJson<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}
