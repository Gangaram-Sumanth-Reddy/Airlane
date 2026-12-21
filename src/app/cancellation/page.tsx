import Link from "next/link";

import { AppBar } from "@/components/site/app-bar";
import { pageMeta } from "@/lib/seo";
import { site, whatsappHref } from "@/lib/site";

export const metadata = pageMeta({
  title: "Cancellation Policy",
  description: "How to cancel or change an Airlane booking request. Confirmed trips and refunds are handled by the team.",
  path: "/cancellation",
});

export default function CancellationPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 pb-8 lg:px-8 lg:py-16">
      <div className="lg:hidden">
        <AppBar title="Cancellation" backHref="/about" />
      </div>
      <p className="type-eyebrow hidden lg:block">Last updated {site.policyUpdated}</p>
      <h1 className="type-page mt-3 hidden lg:block">Cancellation Policy</h1>
      <p className="mt-4">
        This page explains how to cancel or change an {site.name} request. Fees for confirmed trips, waiting time, and refunds have not been published by the business. Where a rule is missing, contact the team before you rely on a charge or a waiver.
      </p>
      <h2>Request, confirmed trip, completed trip</h2>
      <ul>
        <li>A booking request means the form was saved and you have a booking ID. The cab is not confirmed yet.</li>
        <li>A confirmed booking means the team has told you the trip is confirmed.</li>
        <li>A completed booking means the trip has finished.</li>
      </ul>
      <h2>How to cancel</h2>
      <p>Contact the team on WhatsApp or phone. Send the booking ID, your name, and your phone number. There is no cancel button on the website.</p>
      <p>Customer, then WhatsApp or phone, then booking ID, then cancellation request.</p>
      <p>
        No cancellation charge is published for a request that has not been confirmed. After confirmation, any charge has to be told to you by the team. Do not assume cancellation is free once the trip is confirmed.
      </p>
      <p>
        <a href={whatsappHref("Hello Airlane, I want to cancel a booking. Booking ID: ")} className="text-foreground underline underline-offset-4">
          WhatsApp {site.phoneDisplay}
        </a>
        {" · "}
        <a href={`tel:${site.phoneTel}`} className="text-foreground underline underline-offset-4">
          Call {site.phoneDisplay}
        </a>
        {" · "}
        <a href={`mailto:${site.email}`} className="text-foreground underline underline-offset-4">
          {site.email}
        </a>
      </p>
      <h2>Changes</h2>
      <p>
        You can ask to change the date, time, pickup, drop, passenger count, vehicle category, or flight number. The change is subject to the team confirming that a driver is available. Update the team before travelling on the old details.
      </p>
      <h2>Flight changes</h2>
      <p>
        If the flight is delayed, cancelled, rescheduled, or you change your plan, contact the team with the booking ID and the new time. The website does not watch the flight. A waiting allowance has not been published.
      </p>
      <h2>If you do not arrive</h2>
      <p>
        If you cannot be reached or you arrive much later than the agreed time, contact the team as soon as you can. The waiting time and any charge for a missed pickup have not been published.
      </p>
      <h2>If Airlane cancels</h2>
      <p>
        The team may cancel or change a trip if a vehicle or driver is unavailable, the airport restricts the pickup, or something outside reasonable control prevents the trip. They will contact you. This website does not book a replacement automatically.
      </p>
      <h2>Refunds</h2>
      <p>
        The website does not collect payment, so it cannot refund a payment. If you have paid the team directly and a refund applies, the team handles it outside this website. A processing time and any deduction have not been published.
      </p>
      <h2>Updates</h2>
      <p>This policy can change when the business sets cancellation charges or a payment method. The date at the top is the current version. See also the <Link href="/terms" className="text-foreground underline underline-offset-4">Terms & Conditions</Link>.</p>
    </article>
  );
}
