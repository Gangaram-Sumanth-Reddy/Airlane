"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { BookingDraft } from "@/components/booking/draft";
import { formatDisplayDate, formatDisplayTime } from "@/lib/booking/datetime";
import { formatIndianMobile } from "@/lib/booking/phone";
import { tripTypeLabels } from "@/lib/booking/schema";
import { getVehicle } from "@/lib/booking/vehicles";
import { site } from "@/lib/site";

export function ReviewStep({ form, onEdit }: { form: UseFormReturn<BookingDraft>; onEdit: (step: number) => void }) {
  const draft = form.watch();
  const vehicle = draft.vehicleId ? getVehicle(draft.vehicleId) : undefined;
  const whatsapp = draft.whatsappSame ? draft.mobile : draft.whatsapp;

  return (
    <div className="grid gap-3">
      <p className="rounded-2xl bg-[#fff9e6] px-4 py-3 text-sm leading-6">
        This is a request. Airlane will review it and confirm availability and the fare. The cab is not reserved until the team confirms. {site.fareNote}
      </p>
      <Section title="Trip" onEdit={() => onEdit(0)}>
        <Row term="Trip type" value={tripTypeLabels[draft.tripType]} />
        <Row term="Pickup" value={draft.pickup} />
        <Row term="Drop" value={draft.dropoff} />
        <Row term="Date" value={formatDisplayDate(draft.travelDate)} />
        <Row term="Time" value={formatDisplayTime(draft.pickupTime)} />
        <Row term="Flight" value={draft.flightNumber.trim() || "Not added"} />
      </Section>
      <Section title="Passengers and luggage" onEdit={() => onEdit(1)}>
        <Row term="Adults" value={String(draft.adults)} />
        <Row term="Children" value={String(draft.children)} />
        <Row term="Bags" value={String(draft.luggage)} />
        <Row term="Large luggage" value={draft.oversizedLuggage ? "Yes" : "No"} />
      </Section>
      <Section title="Cab" onEdit={() => onEdit(2)}>
        <Row term="Vehicle" value={vehicle ? `${vehicle.name} · up to ${vehicle.passengers} passengers` : "Not selected"} />
        <Row term="Fare" value={site.fareNote} />
      </Section>
      <Section title="Your details" onEdit={() => onEdit(3)}>
        <Row term="Name" value={draft.fullName} />
        <Row term="Mobile" value={formatIndianMobile(draft.mobile.replace(/\D/g, "").slice(-10)) || draft.mobile} />
        <Row term="WhatsApp" value={draft.whatsappSame ? "Same as mobile" : whatsapp || "Not added"} />
        <Row term="Email" value={draft.email.trim() || "Not added"} />
        <Row term="Instructions" value={draft.specialRequests.trim() || "None"} />
      </Section>
    </div>
  );
}

function Section({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="type-label">{title}</h3>
        <button type="button" className="type-label inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline" onClick={onEdit}>
          Edit
        </button>
      </div>
      <dl className="mt-2 grid gap-2">{children}</dl>
    </section>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 text-sm">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}
