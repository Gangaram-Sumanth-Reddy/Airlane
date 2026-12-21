import Link from "next/link";
import { Check, Phone } from "lucide-react";

import type { BookingConfirmation } from "@/components/booking/draft";
import { secondaryButtonClass } from "@/components/booking/form-controls";
import { formatDisplayDate, formatDisplayTime } from "@/lib/booking/datetime";
import { tripTypeLabels } from "@/lib/booking/schema";
import { getVehicle } from "@/lib/booking/vehicles";
import { site, whatsappHref } from "@/lib/site";

export function ReceivedStep({ booking, onReset }: { booking: BookingConfirmation; onReset: () => void }) {
  const vehicle = getVehicle(booking.vehicleId);
  const message = [
    `Hello Airlane, I submitted cab request ${booking.id}.`,
    `${tripTypeLabels[booking.tripType]}: ${booking.pickup} to ${booking.dropoff}.`,
    `${formatDisplayDate(booking.travelDate)} at ${formatDisplayTime(booking.pickupTime)}.`,
    vehicle ? `Vehicle: ${vehicle.name}.` : "",
    "Please confirm availability and the fare.",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-border bg-white px-4 py-6 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#e7f6ee] text-[#1f7a4d]">
          <Check aria-hidden="true" />
        </span>
        <h2 className="type-section mt-4">Your cab request is received</h2>
        <p className="type-reference mt-3">{booking.id}</p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The team will review this request and confirm the fare and availability. This page does not mean a driver has been assigned.
        </p>
      </div>
      <dl className="grid gap-2 rounded-2xl border border-border bg-white p-4 text-sm">
        <Row term="Trip" value={tripTypeLabels[booking.tripType]} />
        <Row term="Pickup" value={booking.pickup} />
        <Row term="Drop" value={booking.dropoff} />
        <Row term="When" value={`${formatDisplayDate(booking.travelDate)} · ${formatDisplayTime(booking.pickupTime)}`} />
        <Row term="Flight" value={booking.flightNumber || "Not added"} />
        <Row term="Passengers" value={`${booking.adults} adults, ${booking.children} children`} />
        <Row term="Bags" value={String(booking.luggage)} />
        <Row term="Vehicle" value={vehicle?.name ?? booking.vehicleId} />
        <Row term="Fare" value={booking.fareNote} />
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">
        <a className={secondaryButtonClass} href={whatsappHref(message)}>
          Chat on WhatsApp
        </a>
        <a className={secondaryButtonClass} href={`tel:${site.phoneTel}`}>
          <Phone aria-hidden="true" className="size-4" />
          Call Airlane
        </a>
      </div>
      <Link href={`/book/status?ref=${booking.id}`} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white">
        Track this request
      </Link>
      <button type="button" className="type-button min-h-11 text-sm" onClick={onReset}>
        Make another request
      </button>
    </div>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}
