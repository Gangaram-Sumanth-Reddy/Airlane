"use client";

import type { UseFormReturn } from "react-hook-form";

import type { BookingDraft } from "@/components/booking/draft";
import { Field } from "@/components/booking/form-controls";

export function DetailsStep({ form, errors }: { form: UseFormReturn<BookingDraft>; errors: Record<string, string> }) {
  const same = form.watch("whatsappSame");

  return (
    <div className="grid gap-4">
      <Field id="fullName" label="Full name" error={errors.fullName}>
        <input
          id="fullName"
          className="field"
          autoComplete="name"
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "fullName-error" : undefined}
          {...form.register("fullName")}
        />
      </Field>
      <Field id="mobile" label="Mobile number" error={errors.mobile}>
        <input
          id="mobile"
          className="field"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          aria-invalid={Boolean(errors.mobile)}
          aria-describedby={errors.mobile ? "mobile-error" : undefined}
          {...form.register("mobile")}
        />
      </Field>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" className="size-5 accent-foreground" {...form.register("whatsappSame")} />
        <span className="type-label">Same as mobile number</span>
      </label>
      {same ? null : (
        <Field id="whatsapp" label="WhatsApp number" error={errors.whatsapp}>
          <input
            id="whatsapp"
            className="field"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.whatsapp)}
            aria-describedby={errors.whatsapp ? "whatsapp-error" : undefined}
            {...form.register("whatsapp")}
          />
        </Field>
      )}
      <Field id="email" label="Email (optional)" error={errors.email}>
        <input
          id="email"
          className="field"
          type="email"
          inputMode="email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...form.register("email")}
        />
      </Field>
      <Field id="specialRequests" label="Additional instructions (optional)" error={errors.specialRequests}>
        <textarea id="specialRequests" className="field" maxLength={500} {...form.register("specialRequests")} />
      </Field>
      <div>
        <label className="flex min-h-12 items-start gap-3">
          <input
            id="consent"
            type="checkbox"
            className="mt-1 size-5 accent-foreground"
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "consent-error" : undefined}
            {...form.register("consent")}
          />
          <span className="text-sm leading-6">Airlane can contact me by phone or WhatsApp about this request.</span>
        </label>
        {errors.consent ? (
          <p id="consent-error" className="field-error" role="alert">
            {errors.consent}
          </p>
        ) : null}
      </div>
    </div>
  );
}
