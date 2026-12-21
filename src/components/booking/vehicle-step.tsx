"use client";

import Image from "next/image";
import type { UseFormReturn } from "react-hook-form";

import type { BookingDraft } from "@/components/booking/draft";
import { site } from "@/lib/site";
import { vehicleCategories } from "@/lib/booking/vehicles";
import { cn } from "@/lib/utils";

export function VehicleStep({ form, errors }: { form: UseFormReturn<BookingDraft>; errors: Record<string, string> }) {
  const adults = form.watch("adults");
  const children = form.watch("children");
  const luggage = form.watch("luggage");
  const selected = form.watch("vehicleId");
  const passengers = adults + children;
  const fitting = vehicleCategories.filter((vehicle) => passengers <= vehicle.passengers && luggage <= vehicle.luggage);

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{site.fareNote} The photographs show the category, not a specific car.</p>
      {fitting.length === 0 ? (
        <p className="rounded-2xl border border-border bg-white p-4 text-sm" role="alert">
          None of the configured categories list enough space for {passengers} passengers and {luggage} bags. Reduce the count, or contact Airlane.
        </p>
      ) : (
        <div className="grid gap-3" role="radiogroup" aria-label="Choose a cab">
          {fitting.map((vehicle) => {
            const isSelected = selected === vehicle.id;
            return (
              <button
                key={vehicle.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={cn(
                  "overflow-hidden rounded-2xl border-2 bg-white text-left",
                  isSelected ? "border-brand bg-selected" : "border-border",
                )}
                onClick={() => form.setValue("vehicleId", vehicle.id, { shouldDirty: true })}
              >
                <span className="relative block aspect-[16/9] bg-secondary">
                  <Image src={vehicle.image} alt={vehicle.imageAlt} fill sizes="(min-width: 768px) 480px, 100vw" className="object-cover" />
                </span>
                <span className="block px-4 py-3">
                  <span className="flex items-center justify-between gap-3">
                    <span className="type-card">{vehicle.name}</span>
                    <span className="text-sm font-semibold">{isSelected ? "Selected" : "Select"}</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Up to {vehicle.passengers} passengers · {vehicle.luggage} bags
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{vehicle.summary}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {errors.vehicleId ? (
        <p className="field-error" role="alert">
          {errors.vehicleId}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Tempo Traveller is not listed. Seat and luggage counts for that category have not been confirmed. For a larger group, contact Airlane.
      </p>
    </div>
  );
}
