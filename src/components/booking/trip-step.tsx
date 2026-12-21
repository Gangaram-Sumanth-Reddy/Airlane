"use client";

import type { UseFormReturn } from "react-hook-form";

import { applyTripType, type BookingDraft } from "@/components/booking/draft";
import { Field } from "@/components/booking/form-controls";
import { LocationField } from "@/components/booking/location-field";
import { BOOKING_WINDOW_DAYS, addCalendarDays, kolkataClock } from "@/lib/booking/datetime";
import { tripTypeLabels, type TripType } from "@/lib/booking/schema";
import { cn } from "@/lib/utils";

export function TripStep({ form, errors }: { form: UseFormReturn<BookingDraft>; errors: Record<string, string> }) {
  const draft = form.watch();
  const clock = kolkataClock(new Date());
  const minDate = clock.date;
  const maxDate = addCalendarDays(clock.date, BOOKING_WINDOW_DAYS);
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="group" aria-label="Trip type">
        {(Object.keys(tripTypeLabels) as TripType[]).map((trip) => (
          <button
            key={trip}
            type="button"
            aria-pressed={draft.tripType === trip}
            className={cn(
              "min-h-11 rounded-lg px-1 text-xs sm:text-sm",
              draft.tripType === trip ? "bg-brand font-semibold text-white" : "text-muted-foreground",
            )}
            onClick={() => form.reset(applyTripType(form.getValues(), trip))}
          >
            {tripTypeLabels[trip]}
          </button>
        ))}
      </div>
      <LocationField id="pickup" label="Pickup location" value={draft.pickup} error={errors.pickup} onChange={(value) => form.setValue("pickup", value, { shouldDirty: true })} />
      <LocationField id="dropoff" label="Drop location" value={draft.dropoff} error={errors.dropoff} onChange={(value) => form.setValue("dropoff", value, { shouldDirty: true })} />
      <div className="grid grid-cols-2 gap-3">
        <Field id="travelDate" label="Travel date" error={errors.travelDate}>
          <input
            id="travelDate"
            className="field"
            type="date"
            min={minDate}
            max={maxDate}
            aria-invalid={Boolean(errors.travelDate)}
            aria-describedby={errors.travelDate ? "travelDate-error" : undefined}
            {...form.register("travelDate")}
          />
        </Field>
        <Field id="pickupTime" label="Pickup time" error={errors.pickupTime}>
          <input
            id="pickupTime"
            className="field"
            type="time"
            aria-invalid={Boolean(errors.pickupTime)}
            aria-describedby={errors.pickupTime ? "pickupTime-error" : undefined}
            {...form.register("pickupTime")}
          />
        </Field>
      </div>
      <Field
        id="flightNumber"
        label={draft.tripType === "airport_pickup" ? "Flight number" : "Flight number, if you have it"}
        error={errors.flightNumber}
        hint={draft.tripType === "airport_pickup" ? "Required for an airport pickup." : "Optional for a drop or round trip."}
      >
        <input
          id="flightNumber"
          className="field uppercase"
          autoCapitalize="characters"
          autoComplete="off"
          aria-invalid={Boolean(errors.flightNumber)}
          aria-describedby={errors.flightNumber ? "flightNumber-error" : "flightNumber-hint"}
          {...form.register("flightNumber")}
        />
      </Field>
    </div>
  );
}
