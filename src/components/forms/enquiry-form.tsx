"use client";

import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { contactEnquirySchema, corporateEnquirySchema, fieldErrors } from "@/lib/booking/schema";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const subjects = [
  ["general", "General enquiry"],
  ["airport_cab", "Airport cab"],
  ["corporate", "Corporate travel"],
  ["existing_booking", "Existing booking"],
  ["service_issue", "Driver or service issue"],
  ["other", "Other"],
] as const;

const requirements = [
  ["individual", "Individual trip"],
  ["multiple", "Multiple passengers"],
  ["advance", "Advance booking"],
  ["recurring", "Recurring requirement"],
] as const;

type Mode = "contact" | "corporate";

export function EnquiryForm({ mode }: { mode: Mode }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [idempotency, setIdempotency] = useState<{ key: string; fingerprint: string }>({ key: "", fingerprint: "" });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload =
      mode === "contact"
        ? {
            kind: "contact" as const,
            fullName: String(form.get("fullName") ?? ""),
            phone: String(form.get("phone") ?? ""),
            email: String(form.get("email") ?? ""),
            subject: String(form.get("subject") ?? ""),
            message: String(form.get("message") ?? ""),
            consent: form.get("consent") === "on",
          }
        : {
            kind: "corporate" as const,
            companyName: String(form.get("companyName") ?? ""),
            contactPerson: String(form.get("contactPerson") ?? ""),
            phone: String(form.get("phone") ?? ""),
            email: String(form.get("email") ?? ""),
            passengerCount: String(form.get("passengerCount") ?? ""),
            requirementType: String(form.get("requirementType") ?? ""),
            pickup: String(form.get("pickup") ?? ""),
            airport: String(form.get("airport") ?? site.airportName),
            frequency: String(form.get("frequency") ?? ""),
            vehicleId: String(form.get("vehicleId") ?? "not_sure"),
            details: String(form.get("details") ?? ""),
            consent: form.get("consent") === "on",
          };

    const parsed = (mode === "contact" ? contactEnquirySchema : corporateEnquirySchema).safeParse(payload);
    if (!parsed.success) {
      setErrors(flatten(fieldErrors(parsed.error)));
      setFormError("Check the form and try again.");
      return;
    }

    const fingerprint = JSON.stringify(parsed.data);
    const key = idempotency.fingerprint === fingerprint && idempotency.key ? idempotency.key : crypto.randomUUID();
    setIdempotency({ key, fingerprint });
    setPending(true);
    setFormError("");
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": key },
        body: JSON.stringify(parsed.data),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string; fieldErrors?: Record<string, string[]>; enquiry?: { id: string } } | null;
      if (!response.ok || !body?.ok || !body.enquiry) {
        setErrors(body?.fieldErrors ? flatten(body.fieldErrors) : {});
        setFormError(body?.error || "We could not save your message. Nothing was sent.");
        return;
      }
      setReference(body.enquiry.id);
      setErrors({});
    } catch {
      setFormError("The connection failed. Try once more. The same message will not be saved twice.");
    } finally {
      setPending(false);
    }
  }

  if (reference) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-white p-5">
        <h3 className="type-section">Your enquiry has been received</h3>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">The team will reply using the contact details you provided. Keep this reference if you follow up.</p>
        <p className="type-reference mt-4">{reference}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      {mode === "corporate" ? (
        <>
          <Field name="companyName" label="Company name" error={errors.companyName} />
          <Field name="contactPerson" label="Contact person" autoComplete="name" error={errors.contactPerson} />
        </>
      ) : (
        <Field name="fullName" label="Full name" autoComplete="name" error={errors.fullName} />
      )}
      <Field name="phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel" error={errors.phone} />
      <Field name="email" label={mode === "corporate" ? "Work email" : "Email, optional"} type="email" inputMode="email" autoComplete="email" error={errors.email} />
      {mode === "contact" ? (
        <Select name="subject" label="Enquiry type" error={errors.subject} options={subjects} />
      ) : (
        <>
          <Field name="passengerCount" label="Employees or passengers" error={errors.passengerCount} />
          <Select name="requirementType" label="Requirement" error={errors.requirementType} options={requirements} />
          <Field name="pickup" label="Pickup location" error={errors.pickup} />
          <Field name="airport" label="Airport" defaultValue={site.airportName} error={errors.airport} />
          <Field name="frequency" label="Expected frequency, optional" error={errors.frequency} />
          <Select
            name="vehicleId"
            label="Preferred vehicle"
            error={errors.vehicleId}
            options={[
              ["not_sure", "Not sure"],
              ["sedan", "Sedan"],
              ["suv", "SUV"],
              ["premium", "Premium"],
            ]}
          />
        </>
      )}
      <div>
        <label className="field-label" htmlFor={mode === "contact" ? "message" : "details"}>
          {mode === "contact" ? "Message" : "Additional requirements, optional"}
        </label>
        <textarea id={mode === "contact" ? "message" : "details"} name={mode === "contact" ? "message" : "details"} className="field" aria-invalid={Boolean(errors.message || errors.details)} />
        {errors.message || errors.details ? <p className="field-error">{errors.message || errors.details}</p> : null}
      </div>
      <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
        <input name="consent" type="checkbox" className="mt-1 size-4" aria-invalid={Boolean(errors.consent)} />
        <span>I agree to be contacted about this enquiry by phone, WhatsApp, or email.</span>
      </label>
      {errors.consent ? <p className="field-error">{errors.consent}</p> : null}
      <button type="submit" className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-xl px-5")} disabled={pending}>
        {pending ? "Sending…" : mode === "contact" ? "Send message" : "Send corporate enquiry"}
      </button>
    </form>
  );
}

function Field({ label, name, error, ...props }: { label: string; name: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} className="field" aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} {...props} />
      {error ? (
        <p id={`${name}-error`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Select({
  label,
  name,
  error,
  options,
}: {
  label: string;
  name: string;
  error?: string;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <select id={name} name={name} className="field" defaultValue="" aria-invalid={Boolean(error)}>
        <option value="" disabled>
          Choose one
        </option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

function flatten(errors: Record<string, string[]>) {
  const next: Record<string, string> = {};
  for (const [key, messages] of Object.entries(errors)) {
    if (messages?.[0]) next[key] = messages[0];
  }
  return next;
}
