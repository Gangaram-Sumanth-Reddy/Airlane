import Link from "next/link";

import { AppBar } from "@/components/site/app-bar";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Terms & Conditions",
  description: "Terms for requesting an Airlane airport cab in Bengaluru. A request is confirmed only when the team contacts you.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 pb-8 lg:px-8 lg:py-16">
      <div className="lg:hidden">
        <AppBar title="Terms" backHref="/about" />
      </div>
      <p className="type-eyebrow hidden lg:block">Last updated {site.policyUpdated}</p>
      <h1 className="type-page mt-3 hidden lg:block">Terms & Conditions</h1>
      <p className="mt-4">
        These terms describe how {site.name} handles cab requests made on this website. They should be reviewed by the business’s legal advisor before the company relies on them. Using the booking form means you accept this process.
      </p>
      <h2>Booking requests</h2>
      <p>
        You can ask for an airport pickup, airport drop, or round trip without creating an account. A submitted request is not a confirmed booking. The team reviews availability and fare, then contacts you. You receive a booking ID for the request. The details you submit need to be accurate.
      </p>
      <h2>Your responsibilities</h2>
      <ul>
        <li>Give a reachable mobile number and keep the phone available.</li>
        <li>Give the correct pickup, drop, date, time, passenger count, and luggage count.</li>
        <li>Give the flight number when the form asks for it.</li>
        <li>Meet at the pickup point shared after confirmation.</li>
      </ul>
      <h2>Confirmation and drivers</h2>
      <p>
        The path is: request submitted, team reviews, driver assigned, customer told. Treat the trip as confirmed only when {site.name} tells you it is confirmed. The driver and vehicle can change if operations require it. Driver details are shared after that confirmation, not when the request is first received.
      </p>
      <h2>Airport pickups and flight changes</h2>
      <p>
        Follow the pickup instructions you are given and stay reachable. If a flight is delayed, early, cancelled, or your plan changes, contact the team with the booking ID. The website does not track flights, and a waiting-time rule has not been published.
      </p>
      <h2>Changes and cancellation</h2>
      <p>
        Cancellation and changes are described in the{" "}
        <Link href="/cancellation" className="text-foreground underline underline-offset-4">
          Cancellation Policy
        </Link>
        . No cancellation fee is published on this website.
      </p>
      <h2>Vehicles</h2>
      <p>
        Sedan, SUV, and Premium are categories with listed passenger and bag limits. The specific car depends on what is assigned. If you need more space than you entered, tell the team before the trip. An alternative category may be offered when the requested one is not available.
      </p>
      <h2>Fares and payment</h2>
      <p>
        {site.fareNote} The website does not take payment and does not show a calculated fare. {site.terminalCharge} How and when you pay is arranged with the team. Online payment is not part of this version.
      </p>
      <h2>Conduct and limits</h2>
      <p>
        Treat the driver respectfully, follow airport rules, and do not carry items that are unsafe or not allowed. Availability depends on drivers and vehicles. Traffic, weather, and airport restrictions can affect the pickup time. The company will make a reasonable effort to provide the requested category, and will contact you if it cannot.
      </p>
      <h2>Other services</h2>
      <p>WhatsApp, phone, and email are operated by their own providers and have their own terms.</p>
      <h2>Liability</h2>
      <p>
        Delays can come from traffic, airport rules, weather, events outside reasonable control, or incorrect information in the request. This section is not a complete legal limit of liability and should be reviewed by the business’s advisor.
      </p>
      <h2>Changes</h2>
      <p>These terms may be updated when the service changes. The date above is the version on the site.</p>
      <h2>Contact</h2>
      <p>
        {site.name}, {site.address}. Phone {site.phoneDisplay}. WhatsApp {site.phoneDisplay}. Email {site.email}.
      </p>
    </article>
  );
}
