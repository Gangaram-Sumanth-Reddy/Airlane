"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { applyTripType, createDraft, type BookingDraft } from "@/components/booking/draft";
import { Field, primaryButtonClass } from "@/components/booking/form-controls";
import { LocationField } from "@/components/booking/location-field";
import { scheduleError } from "@/lib/booking/datetime";
import { tripTypeLabels, type TripType } from "@/lib/booking/schema";
import { whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

export function HeroBooking() {
  const router = useRouter();
  const [draft, setDraft] = useState<BookingDraft>(() => createDraft());
  const [errors, setErrors] = useState<Record<string, string>>({});

  function update<K extends keyof BookingDraft>(key: K, value: BookingDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (draft.pickup.trim().length < 2) next.pickup = "Enter a pickup location.";
    if (draft.dropoff.trim().length < 2) next.dropoff = "Enter a drop location.";
    if (
      draft.pickup.trim() &&
      draft.pickup.trim().localeCompare(draft.dropoff.trim(), undefined, { sensitivity: "accent" }) === 0
    ) {
      next.dropoff = "Pickup and drop locations need to be different.";
    }
    if (!draft.travelDate) next.travelDate = "Choose a travel date.";
    if (!draft.pickupTime) next.pickupTime = "Choose a pickup time.";
    if (draft.travelDate && draft.pickupTime) {
      const schedule = scheduleError(draft.travelDate, draft.pickupTime);
      if (schedule) {
        if (schedule.toLowerCase().includes("time")) next.pickupTime = schedule;
        else next.travelDate = schedule;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const params = new URLSearchParams({
      trip: draft.tripType,
      pickup: draft.pickup.trim(),
      dropoff: draft.dropoff.trim(),
      date: draft.travelDate,
      time: draft.pickupTime,
    });
    router.push(`/book?${params.toString()}`);
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col lg:rounded-2xl lg:border lg:border-border lg:bg-white lg:p-5 lg:shadow-[0_10px_30px_rgba(0,42,98,0.06)]" noValidate>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="group" aria-label="Trip type">
        {(["airport_pickup", "airport_drop"] as TripType[]).map((trip) => (
          <button
            key={trip}
            type="button"
            aria-pressed={draft.tripType === trip}
            className={cn(
              "min-h-11 rounded-lg px-2 text-sm transition-colors",
              draft.tripType === trip ? "bg-brand font-semibold text-white" : "text-muted-foreground",
            )}
            onClick={() => setDraft((current) => applyTripType(current, trip))}
          >
            {tripTypeLabels[trip]}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3">
        <LocationField id="hero-pickup" label="Pickup location" value={draft.pickup} error={errors.pickup} onChange={(value) => update("pickup", value)} />
        <LocationField id="hero-dropoff" label="Drop location" value={draft.dropoff} error={errors.dropoff} onChange={(value) => update("dropoff", value)} />
        <div className="grid grid-cols-2 gap-3">
          <Field id="hero-date" label="Travel date" error={errors.travelDate}>
            <input
              id="hero-date"
              className="field"
              type="date"
              value={draft.travelDate}
              aria-invalid={Boolean(errors.travelDate)}
              onChange={(event) => update("travelDate", event.target.value)}
            />
          </Field>
          <Field id="hero-time" label="Pickup time" error={errors.pickupTime}>
            <input
              id="hero-time"
              className="field"
              type="time"
              value={draft.pickupTime}
              aria-invalid={Boolean(errors.pickupTime)}
              onChange={(event) => update("pickupTime", event.target.value)}
            />
          </Field>
        </div>
      </div>
      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-auto border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:static lg:mx-0 lg:mt-5 lg:border-0 lg:bg-transparent lg:px-0">
        <button type="submit" className={primaryButtonClass}>
          Continue Booking
        </button>
        <a className="mt-1 inline-flex min-h-11 w-full items-center justify-center text-sm font-medium text-brand" href={whatsappHref()}>
          WhatsApp Airlane
        </a>
      </div>
    </form>
  );
}
