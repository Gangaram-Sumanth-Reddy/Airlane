import Link from "next/link";

import { AppBar } from "@/components/site/app-bar";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description: "How Airlane collects, uses, and stores information submitted through the airport cab website.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 pb-8 lg:px-8 lg:py-16">
      <div className="lg:hidden">
        <AppBar title="Privacy" backHref="/about" />
      </div>
      <p className="type-eyebrow hidden lg:block">Last updated {site.policyUpdated}</p>
      <h1 className="type-page mt-3 hidden lg:block">Privacy Policy</h1>
      <p className="mt-4">
        {site.name} uses the details you submit to review a cab request or enquiry and to contact you about it. This page describes the website as it works today.
      </p>
      <h2>Information we collect</h2>
      <p>Depending on the form, we collect:</p>
      <ul>
        <li>Name, mobile number, and WhatsApp number</li>
        <li>Email address, if you provide one</li>
        <li>Pickup and drop locations, travel date, pickup time, and flight number</li>
        <li>Passenger count, bag count, vehicle category, and special requests</li>
        <li>Company and trip details submitted on the corporate or contact form</li>
        <li>A booking or enquiry reference and the time the record was created</li>
      </ul>
      <p>We do not ask for a password, payment card, or government identity number.</p>
      <h2>How we use it</h2>
      <ul>
        <li>To review and confirm cab requests</li>
        <li>To contact you about the booking, driver details, and changes</li>
        <li>To reply to contact and corporate enquiries</li>
        <li>To keep an operational record of the request</li>
      </ul>
      <h2>Who else sees it</h2>
      <p>A booking request is not published and cannot be looked up by booking ID on this website. Information may be shared:</p>
      <ul>
        <li>With the driver assigned to a confirmed trip, so they can complete the pickup</li>
        <li>With a private operations sheet, only if the business has connected that integration on the server</li>
        <li>When a law requires it</li>
      </ul>
      <h2>WhatsApp, phone, and email</h2>
      <p>
        If you consent on the form, the team may contact you by phone or WhatsApp about the request. Email is used when you provide an email address. Messages can include the booking reference, trip details, fare confirmation, and driver details. This website does not send those messages automatically through the WhatsApp Business API.
      </p>
      <h2>Where records are stored</h2>
      <p>
        Requests are stored on the server that hosts the website. If the operator connects a private webhook, a copy can also be sent to their operations tool, such as a private Google Sheet. That sheet is not meant to be public. The website does not use Google Analytics, advertising pixels, or a marketing cookie.
      </p>
      <h2>Security</h2>
      <p>
        Forms are checked on the server. Booking records are not listed through a public address. Secrets used for an operations webhook stay on the server. These are ordinary controls, not a promise that data cannot be exposed if a server or mailbox is compromised.
      </p>
      <h2>How long records are kept</h2>
      <p>
        A retention period has not been set by the business. Records are kept so the team can operate and support the trip. You can ask for access, a correction, or deletion using the contact details below. A record needed for an active trip may be kept until that trip is finished.
      </p>
      <h2>Other websites</h2>
      <p>WhatsApp and your email or phone app are separate services with their own policies. This site does not embed a map.</p>
      <h2>Changes</h2>
      <p>This policy will be updated if the way information is collected or stored changes. The date at the top is the latest version on the website.</p>
      <h2>Contact</h2>
      <p>
        {site.name}, {site.address}. Phone {site.phoneDisplay}. Email {site.email}.
      </p>
      <p>
        <Link href="/contact" className="text-foreground underline underline-offset-4">
          Contact Us
        </Link>
      </p>
    </article>
  );
}
