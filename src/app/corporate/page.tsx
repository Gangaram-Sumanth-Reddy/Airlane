import { EnquiryForm } from "@/components/forms/enquiry-form";
import { ClosingCta, FaqList, PageIntro, VehicleGrid } from "@/components/site/sections";
import { pageMeta } from "@/lib/seo";
import { corporateFaqs, site, whatsappHref } from "@/lib/site";

export const metadata = pageMeta({
  title: "Corporate Travel",
  description: "Request airport transportation for employees, guests, and business travel in Bengaluru with Airlane.",
  path: "/corporate",
});

const audiences = ["Companies", "Startups", "Corporate employees", "Business travellers", "Executive teams", "Visiting clients and guests", "Event and conference teams"];

export default function CorporatePage() {
  return (
    <>
      <PageIntro
        title="Corporate"
        lede="Ask Airlane to arrange airport transportation for employees, guests, and scheduled trips. Each request is reviewed before it is confirmed."
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 sm:flex-row md:px-8">
        <a href="#enquiry" className="type-button inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 text-primary-foreground">
          Request Corporate Service
        </a>
        <a href={whatsappHref("Hello Airlane, I have a corporate airport transfer enquiry.")} className="type-button inline-flex h-12 items-center justify-center rounded-xl border border-border bg-white px-5">
          WhatsApp Us
        </a>
      </div>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1.1fr_0.9fr] md:px-8">
        <div>
          <h2 className="type-section">What can be requested</h2>
          <ul className="mt-4 space-y-2 text-sm leading-6">
            <li>Employee airport transfers</li>
            <li>Business traveller transfers</li>
            <li>Executive airport pickups</li>
            <li>Airport drop-offs</li>
            <li>Advance and scheduled bookings</li>
            <li>Group transportation, confirmed by the team rather than as a listed vehicle</li>
          </ul>
        </div>
        <div>
          <h2 className="type-section">Who it is for</h2>
          <ul className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {audiences.map((item) => (
              <li key={item} className="border-t border-border py-2">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
          <h2 className="type-section">Booking options</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {[
              ["Individual trips", "Airport transportation for one employee or visitor."],
              ["Multiple passengers", "A request for a team travelling together."],
              ["Advance bookings", "Share dates you already know. The trip is confirmed later."],
              ["Recurring requirements", "Tell the team if the company needs airport trips regularly. There is no contract product on this website."],
            ].map(([title, text]) => (
              <article key={title} className="border-t border-border pt-4">
                <h3 className="type-card">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <h2 className="type-section">Vehicle categories</h2>
        <div className="mt-8">
          <VehicleGrid />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <h2 className="type-section">How a company request is handled</h2>
        <ol className="mt-6 max-w-xl list-decimal space-y-2 pl-5 text-sm leading-6">
          <li>You submit the requirement.</li>
          <li>The team reviews it.</li>
          <li>The trip is confirmed with you.</li>
          <li>A driver is assigned.</li>
          <li>The passenger receives the trip details.</li>
        </ol>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          Support for new bookings, several bookings, schedule changes, and driver coordination is by phone {site.phoneDisplay}, WhatsApp, or {site.email}. Availability is not guaranteed on the website.
        </p>
      </section>

      <section id="enquiry" className="scroll-mt-24 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[0.8fr_1.2fr] md:px-8">
          <div>
            <h2 className="type-section">Corporate enquiry</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">This form is separate from a passenger booking. The team replies with what they can arrange.</p>
          </div>
          <EnquiryForm mode="corporate" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <h2 className="type-section">Questions</h2>
        <div className="mt-6">
          <FaqList items={corporateFaqs} />
        </div>
      </section>

      <ClosingCta
        title="Need airport transportation for your business?"
        lede="Tell us the requirement and the team will help arrange the right category."
        primaryHref="#enquiry"
        primaryLabel="Request Corporate Service"
        secondaryHref="/contact"
        secondaryLabel="Contact Us"
      />
    </>
  );
}
