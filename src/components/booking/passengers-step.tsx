"use client";

import type { UseFormReturn } from "react-hook-form";

import type { BookingDraft } from "@/components/booking/draft";
import { Counter, Field } from "@/components/booking/form-controls";

export function PassengersStep({ form, errors }: { form: UseFormReturn<BookingDraft>; errors: Record<string, string> }) {
  const adults = form.watch("adults");
  const children = form.watch("children");
  const luggage = form.watch("luggage");
  const oversized = form.watch("oversizedLuggage");
  const maxChildren = Math.max(0, 6 - adults);

  return (
    <div className="grid gap-3">
      <Counter id="adults" label="Adults" hint="Age 12 and above" value={adults} min={1} max={6} onChange={(value) => form.setValue("adults", value, { shouldDirty: true })} />
      {errors.adults ? <p className="field-error">{errors.adults}</p> : null}
      <Counter
        id="children"
        label="Children"
        hint="Under 12, if any are travelling"
        value={children}
        min={0}
        max={maxChildren}
        onChange={(value) => form.setValue("children", value, { shouldDirty: true })}
      />
      {errors.children ? <p className="field-error">{errors.children}</p> : null}
      <Counter id="luggage" label="Number of bags" value={luggage} min={0} max={8} onChange={(value) => form.setValue("luggage", value, { shouldDirty: true })} />
      {errors.luggage ? <p className="field-error">{errors.luggage}</p> : null}
      <label className="flex min-h-12 items-start gap-3 rounded-2xl border border-border bg-white px-3 py-3">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-foreground"
          checked={oversized}
          onChange={(event) => form.setValue("oversizedLuggage", event.target.checked, { shouldDirty: true })}
        />
        <span>
          <span className="type-label">Large or special luggage</span>
          <span className="mt-1 block text-sm text-muted-foreground">Golf bags, boxes, or anything that may not fit in a normal boot.</span>
        </span>
      </label>
      <Field id="specialRequests" label="Special requirements (optional)" error={errors.specialRequests}>
        <textarea id="specialRequests" className="field" maxLength={500} {...form.register("specialRequests")} />
      </Field>
      <p className="text-sm text-muted-foreground">For more than six passengers, call Airlane or send a corporate enquiry.</p>
    </div>
  );
}
