import { Suspense } from "react";

import { BookingFlow } from "@/components/booking/booking-flow";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Book a Cab",
  description: "Request an Airlane airport cab in Bengaluru. Add your trip, choose a vehicle category, and submit your details for confirmation.",
  path: "/book",
});

export default function BookPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-sm text-muted-foreground">Loading the booking form…</p>}>
      <BookingFlow />
    </Suspense>
  );
}
