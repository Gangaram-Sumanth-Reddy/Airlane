import { HeroBooking } from "@/components/home/hero-booking";
import { AppBar } from "@/components/site/app-bar";
import { site } from "@/lib/site";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "TaxiService",
  name: site.name,
  description: site.description,
  url: site.siteUrl,
  telephone: site.phoneTel,
  email: site.email,
  areaServed: "Bengaluru",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Bengaluru",
    addressRegion: "Karnataka",
    addressCountry: "IN",
  },
};

const nextSteps = [
  "Add passengers and luggage.",
  "Choose Sedan, SUV, or Premium.",
  "Leave your name and phone. No account is required.",
  "Airlane reviews the request before anyone is assigned.",
] as const;

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <section className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-2 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start lg:px-8 lg:pt-10">
        <div className="flex min-h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom))] flex-col lg:min-h-0">
          <div className="lg:hidden">
            <AppBar title="Book Ride" />
          </div>
          <p className="-mt-2 mb-4 text-sm text-muted-foreground lg:hidden">Your airport ride, made simple.</p>
          <h1 className="mb-5 hidden max-w-sm text-4xl leading-[1.15] font-bold tracking-tight lg:block">Your airport ride, made simple.</h1>
          <div className="flex flex-1 flex-col">
            <HeroBooking />
          </div>
        </div>
        <aside className="hidden rounded-3xl border border-border bg-white p-8 lg:block">
          <h2 className="text-lg font-semibold">After you continue</h2>
          <ol className="mt-5 grid gap-4">
            {nextSteps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-selected text-sm font-semibold text-brand">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm leading-6 text-muted-foreground">{site.fareNote} This screen does not track a car or assign a driver.</p>
        </aside>
      </section>
    </>
  );
}
