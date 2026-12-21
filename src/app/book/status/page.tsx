import { Suspense } from "react";
import type { Metadata } from "next";

import { StatusReference } from "@/components/booking/status-reference";
import { AppBar } from "@/components/site/app-bar";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Track",
  description: "Ask Airlane for the status of an airport cab request. This screen does not track a car.",
  path: "/book/status",
});

const stages = [
  { title: "Request received", text: "The request was saved. This is the only status the app can create." },
  { title: "Team confirmation pending", text: "Someone at Airlane is reviewing availability and the fare." },
  { title: "Booking confirmed", text: "The team has confirmed the trip and the fare with you." },
  { title: "Driver assigned", text: "The team has shared the driver details by phone or WhatsApp." },
  { title: "Cancelled", text: "The request was cancelled. Contact Airlane if you still need the trip." },
] as const;

export default function BookingStatusPage() {
  return (
    <article className="mx-auto w-full max-w-lg px-4 lg:max-w-3xl lg:px-8 lg:py-8">
      <div className="lg:hidden">
        <AppBar title="Track" />
      </div>
      <h1 className="hidden text-3xl font-bold tracking-tight lg:block">Track a request</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Enter the reference from your request. This screen does not load the booking, track a car, or assign a driver. The team confirms the status by phone or WhatsApp.
      </p>
      <Suspense fallback={<p className="mt-6 text-sm text-muted-foreground">Loading the reference…</p>}>
        <StatusReference />
      </Suspense>
      <h2 className="mt-8 text-base font-semibold">What the team can tell you</h2>
      <ol className="mt-3 grid gap-2">
        {stages.map((stage, index) => (
          <li key={stage.title} className="rounded-2xl border border-border bg-white px-4 py-3">
            <p className="text-xs font-medium text-muted-foreground">0{index + 1}</p>
            <h3 className="mt-1 font-semibold">{stage.title}</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{stage.text}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}
