"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

import { primaryButtonClass, secondaryButtonClass } from "@/components/booking/form-controls";
import { site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

const referencePattern = /^AL-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export function StatusReference() {
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("ref") ?? "");
  const reference = referencePattern.test(value.trim().toUpperCase()) ? value.trim().toUpperCase() : "";
  const message = reference
    ? `Hello Airlane, please share the status for ${reference}.`
    : "Hello Airlane, I need a booking update.";

  return (
    <div className="mt-5 grid gap-3">
      <label className="field-label" htmlFor="booking-reference">
        Booking reference
      </label>
      <input
        id="booking-reference"
        className="field uppercase"
        value={value}
        autoCapitalize="characters"
        autoComplete="off"
        placeholder="AL-XXXXXXXX"
        onChange={(event) => setValue(event.target.value.toUpperCase())}
      />
      <p className="text-sm leading-6 text-muted-foreground">
        {reference
          ? `${reference} is ready to share with the team. Airlane does not look this reference up on this screen.`
          : "A reference looks like AL- followed by 8 letters or numbers. This screen cannot look one up."}
      </p>
      <a className={cn(primaryButtonClass)} href={whatsappHref(message)}>
        Ask on WhatsApp
      </a>
      <a className={secondaryButtonClass} href={`tel:${site.phoneTel}`}>
        Call {site.phoneDisplay}
      </a>
    </div>
  );
}
