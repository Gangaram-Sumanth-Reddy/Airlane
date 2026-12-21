import Image from "next/image";
import Link from "next/link";

import { ClosingCta, FaqList, PageIntro, RouteList, VehicleGrid } from "@/components/site/sections";
import { pageMeta } from "@/lib/seo";
import { airportFaqs, site, whatsappHref } from "@/lib/site";

export const metadata = pageMeta({
  title: "Airport Transfers",
  description: "Airport pickup and drop requests for Kempegowda International Airport with Airlane in Bengaluru.",
  path: "/airport-transfers",
});

export default function AirportTransfersPage() {
  return (
    <>
      <PageIntro
        title="Airport transfers"
        lede={`Request a pickup or drop at ${site.airportName}. Airlane confirms the fare and driver after reviewing the request.`}
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 sm:flex-row md:px-8">
        <Link href="/book?trip=airport_pickup" className="type-button inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 text-primary-foreground">
          Book a Cab
        </Link>
        <a href={whatsappHref()} className="type-button inline-flex h-12 items-center justify-center rounded-xl border border-border bg-white px-5">
          WhatsApp Us
        </a>
      </div>
      <figure className="mx-auto mt-10 hidden max-w-6xl px-5 md:block md:px-8">
        <div className="relative aspect-[16/7] overflow-hidden rounded-2xl bg-secondary">
          <Image src="/images/terminal.jpg" alt="Aircraft facing an airport terminal from the apron." fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" priority />
        </div>
      </figure>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2 md:px-8">
        <div>
          <h2 className="type-section">Airport pickup</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li>You add the flight number with the trip details.</li>
            <li>The team reviews the request and confirms whether it can be taken.</li>
            <li>A driver is assigned after confirmation.</li>
            <li>You receive the driver and pickup details by phone or WhatsApp.</li>
            <li>You meet at the point the team has shared.</li>
          </ol>
          <Link href="/book?trip=airport_pickup" className="mt-5 inline-flex text-sm font-medium text-foreground underline underline-offset-4">
            Book airport pickup
          </Link>
        </div>
        <div>
          <h2 className="type-section">Airport drop</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li>Choose the pickup location and {site.airportName} as the drop.</li>
            <li>Set the date and the time you want to be collected.</li>
            <li>Choose a vehicle category.</li>
            <li>Submit the request.</li>
            <li>The team confirms the booking before the trip.</li>
          </ol>
          <Link href="/book?trip=airport_drop" className="mt-5 inline-flex text-sm font-medium text-foreground underline underline-offset-4">
            Book airport drop
          </Link>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
          <h2 className="type-section">From request to pickup</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">Enter the trip, choose a vehicle, request the cab, get confirmation, then meet the driver.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <h2 className="type-section">Flight details and delays</h2>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground">
          Add the flight number on an airport pickup. If the flight is early, delayed, cancelled, or rescheduled, contact the team with your booking ID. This website does not track flights. A waiting time and any related charge have not been published.
        </p>
        <p className="mt-4 max-w-3xl text-sm leading-7">{site.terminalCharge}</p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <h2 className="type-section">Vehicle options</h2>
        <div className="mt-8">
          <VehicleGrid />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <h2 className="type-section">Popular airport routes</h2>
        <div className="mt-6">
          <RouteList />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <h2 className="type-section">After you land</h2>
        <div className="mt-4 max-w-3xl space-y-3 text-sm leading-7 text-muted-foreground">
          <p>The meeting point is shared with the driver details. It is not fixed on this page because the operating procedure has not been published beyond that.</p>
          <p>If you cannot find the driver, call or WhatsApp {site.phoneDisplay} and keep the booking ID ready.</p>
          <p>Driver name, phone number, and vehicle registration are sent after confirmation. They are not included when the request is first received.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <h2 className="type-section">Questions</h2>
        <div className="mt-6">
          <FaqList items={airportFaqs} />
        </div>
      </section>

      <ClosingCta
        title="Need an airport cab?"
        lede="Send the trip details and the team will confirm what can be arranged."
        primaryHref="/book"
        primaryLabel="Book a Cab"
        secondaryHref={whatsappHref()}
        secondaryLabel="WhatsApp Us"
      />
    </>
  );
}
