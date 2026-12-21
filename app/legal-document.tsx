import type { ReactNode } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import styles from "./legal-document.module.css";

type DocumentSection = { id: string; title: string; content: ReactNode };

function privacySections(email: string): DocumentSection[] {
  return [
    {
      id: "booking-information", title: "Information used for your ride",
      content: <>
        <p>When you confirm a ride, Airlane saves the details needed to arrange it.</p>
        <ol>
          <li><strong>Trip details.</strong> Your airport terminal, Bengaluru pickup and drop-off addresses, pickup date and time, vehicle choice and any flight number you enter.</li>
          <li><strong>Passenger details.</strong> The passenger name, mobile number and email address you provide. If you book for someone else, get their permission to share their details.</li>
          <li><strong>Booking record.</strong> Your booking ID, estimated fare, creation time and ride status. Once a driver is assigned, the record can also include their name, contact number and vehicle registration.</li>
        </ol>
      </>,
    },
    {
      id: "using-information", title: "How Airlane uses this information",
      content: <>
        <p>The bookings team uses your trip and contact details to arrange a vehicle, coordinate pickup, answer questions and handle requests to change or cancel a ride. Sign in with your verified mobile number to see your account’s bookings on another device. For an older guest booking, use its booking ID and original mobile number.</p>
        <p>The booking service also uses network information, such as an IP address, to limit repeated submissions and unsuccessful lookup attempts.</p>
      </>,
    },
    {
      id: "service-providers", title: "Who receives booking information",
      content: <>
        <p>Airlane’s booking service stores your ride record so the team can manage it and you can check its status. When confirmations are enabled, Airlane sends your email address and booking summary to Resend for email delivery. The bookings team may also receive your trip and contact details by email.</p>
        <p>Supabase Auth and its SMS provider handle mobile verification codes. Staff can share the pickup details and passenger contact with the assigned driver through WhatsApp. Once a driver is assigned, you can see their contact and vehicle details in <strong>Track ride</strong>. If you call or message them, the phone or messaging service handles that communication.</p>
        <p>The contact form records your enquiry and contact details for the support team. Include only the details the team needs to help with your ride.</p>
      </>,
    },
    {
      id: "addresses", title: "Address search and location",
      content: <p>As you type a Bengaluru address or landmark, your browser sends the search text to Photon, an address search service, to suggest matches. The address you select becomes part of your booking when you confirm the ride. The Location Access switch in Ride Preferences saves a choice in your ride preferences. Changing it does not start GPS tracking.</p>,
    },
    {
      id: "device-storage", title: "What stays on your device",
      content: <>
        <p>When you sign in, a protected session cookie connects your browser to your passenger account. Airlane stores your verified mobile, profile, saved places, preferences and booking history on its server. Older guest bookings and guest preferences can also be stored on this device.</p>
        <p>You can edit your profile, remove saved places or clear Airlane’s site data in your browser. Signing out ends this browser’s passenger session. Removing a closed ride from My Bookings hides it from your history. Airlane retains its operational booking and assignment records.</p>
      </>,
    },
    {
      id: "testimonials", title: "Sharing a testimonial",
      content: <>
        <p>When you send a testimonial, Airlane saves your first name, star rating, review and choice about publication. You can also attach a photo. Airlane keeps a web-sized copy with embedded metadata removed and stores it privately with your review.</p>
        <p>If you select the publication checkbox, Airlane may show your first name, rating, review and attached photo on its website. Leave it unchecked to keep the submission private. To change your choice or ask us to remove your photo or review, <a href="/contact">contact Airlane</a> with your first name and the wording of your review.</p>
      </>,
    },
    {
      id: "privacy-requests", title: "Managing your data and contacting Airlane",
      content: <>
        <p>Open <strong>Booking Details</strong> to delete a completed or cancelled ride. For bookings linked to a mobile number, Airlane checks the booking ID and that number before deleting the booking record. Copies of confirmations already delivered to an inbox or chat are managed in those services.</p>
        <p>To ask what information Airlane holds, request a correction or deletion, or raise a privacy concern, email <a href={`mailto:${email}`}>{email}</a> or visit <a href="/contact">Contact Airlane</a>. For a ride-specific request, include your booking ID and the detail you want us to review.</p>
      </>,
    },
  ];
}

const termsSections: DocumentSection[] = [
  {
    id: "airport-service", title: "Airport pickup and drop-off",
    content: <p>Airlane takes bookings between Bengaluru and Kempegowda International Airport (BLR). For an airport pickup, select the terminal where you will arrive. For an airport drop-off, enter the Bengaluru address you want to leave from and the terminal shown on your flight itinerary.</p>,
  },
  {
    id: "making-a-booking", title: "Making a booking",
    content: <>
      <p>Review the trip summary before you confirm. If you arrange a ride for another passenger, make sure you have permission to provide their contact details and share the booking confirmation with them.</p>
      <ol>
        <li><strong>Pickup time.</strong> All times are in Indian Standard Time (IST). Choose when you want the vehicle to meet you. For an arrival, allow time to collect bags. For a departure, allow time for the drive and airport check-in.</li>
        <li><strong>Vehicle capacity.</strong> Check the listed seats and luggage allowance against the passengers and bags travelling.</li>
        <li><strong>Contact details.</strong> Use a number the bookings team can reach if it needs to clarify your pickup. Check any flight number you choose to include.</li>
      </ol>
    </>,
  },
  {
    id: "confirmation", title: "Confirmation and driver assignment",
    content: <>
      <p>Your booking is confirmed when the confirmation page displays a booking ID. Keep this ID for support. Open <a href="/my-bookings">My Bookings</a> to check the scheduled time, route, vehicle and fare estimate.</p>
      <p>Driver assignment is a separate step. Once the details appear in <strong>Track ride</strong>, use the driver’s contact number to agree on the meeting point. If your flight changes or you cannot find your driver, contact Airlane with your booking ID and updated timing.</p>
    </>,
  },
  {
    id: "fares", title: "Fare estimates, GST and payment",
    content: <p>Before you confirm, Airlane shows the base fare, estimated GST and estimated total in Indian rupees. The total already includes the GST shown. Confirming a booking does not charge a card or collect an online payment. The final fare may vary with the actual journey. For a fare question, refer to the estimate in your Booking Details when you contact Airlane.</p>,
  },
  {
    id: "changes", title: "Changes and cancellations",
    content: <>
      <p>To change a terminal, pickup time, address or vehicle, give Airlane your booking ID and the new details. The team will confirm whether it can accommodate the change.</p>
      <p>To request cancellation, select <strong>Request cancellation</strong> in Booking Details and send the message to the team. Check for confirmation that your ride has been cancelled. Clearing your browser history or logging out leaves the reservation in place.</p>
    </>,
  },
  {
    id: "using-the-service", title: "Booking responsibly",
    content: <p>Use the booking and lookup tools for rides you arrange or are authorised to manage. Keep the booking ID and passenger phone number private. Use driver contact details only to coordinate the booked ride, and follow the pickup and traffic directions at your terminal.</p>,
  },
  {
    id: "help", title: "Questions about your booking",
    content: <p>For help with a pickup, a cancellation request or a fare concern, use <a href="/contact">Contact Airlane</a> and include your booking ID. The <a href="/faqs">ride FAQs</a> also explain terminal selection, vehicle capacity and how to find your driver.</p>,
  },
];

function SectionLinks({ sections }: { sections: DocumentSection[] }) {
  return <ol className={styles.links}>
    {sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}
  </ol>;
}

import type {SiteCopy} from "@/lib/platform/public-site";
export function LegalDocument({ kind, email, onBack, copy }: {
  copy?:SiteCopy;
  kind: "privacy" | "terms"; email: string; onBack: () => void;
}) {
  if (copy) return <main className={styles.page}><article className={styles.inner}><button className={styles.back} onClick={onBack}><ArrowLeft size={16}/> About Airlane</button><header className={styles.header}><h1>{copy.title}</h1></header><div className={styles.document} style={{whiteSpace:"pre-line"}}>{copy.body}</div></article></main>;
  const privacy = kind === "privacy";
  const sections = privacy ? privacySections(email) : termsSections;
  return <main className={styles.page}>
    <div className={styles.inner}>
      <button type="button" className={styles.back} onClick={onBack}><ArrowLeft size={16} aria-hidden="true"/> About Airlane</button>
      <header className={styles.header}>
        <h1>{privacy ? "Privacy Policy" : "Terms & Conditions"}</h1>
        <p className={styles.updated}>Last updated <time dateTime="2026-11-22">22 November 2026</time></p>
      </header>
      <div className={styles.layout}>
        <article className={styles.document}>
          <p className={styles.intro}>{privacy
            ? <>This policy explains how Airlane handles your information when you search for an address, book a Bengaluru airport ride or contact our team. It also explains what your browser saves and how to ask us to correct or delete your details.</>
            : <>These terms apply when you use Airlane to arrange an airport ride for yourself or another passenger. Please read them before confirming your booking, especially the sections on pickup times, estimated fares and cancellations.</>}
          </p>
          <p>{privacy
            ? <>For the conditions that apply to a ride, read the <a href="/terms-and-conditions">Terms &amp; Conditions</a>.</>
            : <>For details on how Airlane handles passenger and booking information, read the <a href="/privacy-policy">Privacy Policy</a>.</>}
          </p>
          <details className={styles.mobileContents}>
            <summary>On this page <ChevronDown size={16} aria-hidden="true"/></summary>
            <nav aria-label="Document sections"><SectionLinks sections={sections}/></nav>
          </details>
          {sections.map((section, index) => <section key={section.id} id={section.id} className={styles.section}>
            <h2><span>{index + 1}.</span> {section.title}</h2>
            {section.content}
          </section>)}
        </article>
        <nav className={styles.contents} aria-label="On this page">
          <h2>On this page</h2>
          <SectionLinks sections={sections}/>
        </nav>
      </div>
    </div>
  </main>;
}
