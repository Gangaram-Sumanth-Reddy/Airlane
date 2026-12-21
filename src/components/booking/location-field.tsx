"use client";

import { useEffect, useId, useState } from "react";
import { MapPin, X } from "lucide-react";

import { Field } from "@/components/booking/form-controls";
import { locationSuggestions } from "@/lib/site";
import { cn } from "@/lib/utils";

export function LocationField({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const places = locationSuggestions.filter((place) => place.toLowerCase().includes(value.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <Field id={id} label={label} error={error}>
      <button
        id={id}
        type="button"
        className={cn("field flex items-center gap-2 text-left", !value && "text-muted-foreground")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => setOpen(true)}
      >
        <MapPin aria-hidden="true" className="size-4 shrink-0 text-brand" />
        <span className="truncate">{value || "Choose a place"}</span>
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/20" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="max-h-[80dvh] w-full overflow-y-auto rounded-t-2xl bg-white pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 pt-4">
              <h2 id={titleId} className="text-base font-semibold">
                {label}
              </h2>
              <button type="button" className="inline-flex size-11 items-center justify-center rounded-full" aria-label="Close" onClick={() => setOpen(false)}>
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <p className="px-4 text-sm text-muted-foreground">Type a place, or choose one Airlane already serves.</p>
            <div className="grid gap-3 px-4 py-4">
              <input className="field" value={value} autoComplete="off" autoFocus aria-label={label} onChange={(event) => onChange(event.target.value)} />
              <ul className="grid gap-1">
                {(places.length ? places : locationSuggestions).map((place) => (
                  <li key={place}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center rounded-xl px-3 text-left text-sm font-medium hover:bg-secondary"
                      onClick={() => {
                        onChange(place);
                        setOpen(false);
                      }}
                    >
                      {place}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="type-button h-12 rounded-xl bg-primary text-primary-foreground" onClick={() => setOpen(false)}>
                Use this place
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Field>
  );
}
