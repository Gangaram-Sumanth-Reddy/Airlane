import Link from "next/link";

import { AppBar } from "@/components/site/app-bar";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "About",
  description: "Airlane arranges airport cab requests in Bengaluru. The team confirms the fare and driver after the request.",
  path: "/about",
});

const facts = [
  ["Service", `Airport pickups, drops, and round trips at ${site.airportName}.`],
  ["How it works", "You send a request. A person reviews it, then confirms the fare and driver by phone or WhatsApp."],
  ["What this app does not do", "There is no account, live map, online payment, or automatic driver assignment."],
  ["Where", site.address],
] as const;

const legal = [
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Cancellation", "/cancellation"],
  ["Transfers", "/airport-transfers"],
  ["Corporate", "/corporate"],
] as const;

export default function AboutPage() {
  return (
    <article className="mx-auto w-full max-w-lg px-4 pb-4 lg:max-w-3xl lg:px-8 lg:pt-14">
      <div className="lg:hidden">
        <AppBar title="Airlane" />
      </div>
      <h1 className="hidden text-3xl font-bold tracking-tight lg:block">Airlane</h1>
      <p className="mt-3 text-base leading-6 text-muted-foreground">{site.tagline}</p>
      <dl className="mt-6 grid gap-3">
        {facts.map(([title, text]) => (
          <div key={title} className="rounded-2xl border border-border bg-white px-4 py-4">
            <dt className="text-sm font-semibold">{title}</dt>
            <dd className="mt-1 text-sm leading-6 text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm leading-6 text-muted-foreground">
        A company history, fleet size, and years of operation have not been published, so they are not shown here.
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {legal.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="flex min-h-12 items-center justify-center rounded-xl border border-border bg-white text-sm font-medium">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}
