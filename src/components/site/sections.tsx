import Image from "next/image";
import Link from "next/link";

import { primaryButtonClass, secondaryButtonClass } from "@/components/booking/form-controls";
import { AppBar } from "@/components/site/app-bar";
import { routeHref, serviceRoutes, site, vehicles } from "@/lib/site";

export function PageIntro({
  title,
  lede,
  backHref = "/about",
}: {
  title: string;
  lede: string;
  backHref?: string;
}) {
  return (
    <header className="mx-auto max-w-6xl px-4 pb-4 lg:px-8 lg:pt-14 lg:pb-6">
      <div className="lg:hidden">
        <AppBar title={title} backHref={backHref} />
      </div>
      <h1 className="type-page hidden max-w-3xl lg:block">{title}</h1>
      <p className="type-support max-w-2xl lg:mt-4">{lede}</p>
    </header>
  );
}

export function FaqList({ items }: { items: readonly { question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((item) => (
        <details key={item.question} className="faq group">
          <summary className="flex items-center justify-between gap-4 py-4 text-left text-base font-medium">
            {item.question}
            <span aria-hidden="true" className="text-muted-foreground group-open:hidden">
              +
            </span>
            <span aria-hidden="true" className="hidden text-muted-foreground group-open:inline">
              –
            </span>
          </summary>
          <p className="max-w-3xl pb-5 text-sm leading-6 text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function VehicleGrid() {
  return (
    <div className="grid gap-8 md:grid-cols-3">
      {vehicles.map((vehicle) => (
        <article key={vehicle.id} className="min-w-0">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-secondary">
            <Image
              src={vehicle.image}
              alt={vehicle.imageAlt}
              fill
              sizes="(min-width: 768px) 30vw, 100vw"
              className="object-cover"
            />
          </div>
          <h3 className="type-card mt-4">{vehicle.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Up to {vehicle.passengers} passengers · {vehicle.luggage} bags
          </p>
          <p className="mt-3 text-sm leading-6">{vehicle.summary}</p>
          <p className="mt-2 text-sm text-muted-foreground">{vehicle.suitableFor}</p>
          <Link href={`/book?vehicle=${vehicle.id}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-foreground underline underline-offset-4">
            Choose this cab
          </Link>
        </article>
      ))}
    </div>
  );
}

export function RouteList() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {serviceRoutes.map((route) => (
        <li key={route.to} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-medium">
              {site.airportShort} and {route.to}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{route.summary}</p>
          </div>
          <div className="flex shrink-0 gap-4 text-sm">
            <Link href={routeHref("airport_pickup", route.to)} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">
              Book pickup
            </Link>
            <Link href={routeHref("airport_drop", route.to)} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">
              Book drop
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ClosingCta({
  title,
  lede,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: {
  title: string;
  lede: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-8 lg:px-8">
      <div className="grid gap-4 rounded-2xl border border-border bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{lede}</p>
        </div>
        <div className="grid gap-2 sm:w-56">
          <Link href={primaryHref} className={primaryButtonClass}>
            {primaryLabel}
          </Link>
          {secondaryHref.startsWith("http") || secondaryHref.startsWith("mailto") || secondaryHref.startsWith("tel") ? (
            <a href={secondaryHref} className={secondaryButtonClass}>
              {secondaryLabel}
            </a>
          ) : (
            <Link href={secondaryHref} className={secondaryButtonClass}>
              {secondaryLabel}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

