import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";

export const primaryButtonClass =
  "type-button inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-primary-foreground transition-transform transition-colors hover:brightness-95 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "type-button inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 text-foreground";

export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Counter({
  id,
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white px-3 py-3">
      <div>
        <p id={`${id}-label`} className="type-label">
          {label}
        </p>
        {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-white disabled:opacity-40"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus aria-hidden="true" />
        </button>
        <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite" aria-labelledby={`${id}-label`}>
          {value}
        </span>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-white disabled:opacity-40"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const stepLabels = ["Trip", "Passengers", "Cab", "Details", "Review"] as const;

export function StepProgress({ step }: { step: number }) {
  return (
    <ol aria-label="Booking progress" className="grid grid-cols-5 gap-1.5">
      {stepLabels.map((label, index) => {
        const state = index === step ? "current" : index < step ? "complete" : "upcoming";
        return (
          <li key={label} className="min-w-0">
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-full border text-sm font-semibold",
                state === "current" && "border-brand bg-brand text-white",
                state === "complete" && "border-foreground bg-foreground text-white",
                state === "upcoming" && "border-border bg-white text-muted-foreground",
              )}
              aria-current={state === "current" ? "step" : undefined}
            >
              {index + 1}
            </span>
            <span className={cn("mt-1 block truncate text-[0.7rem] font-medium", state === "upcoming" ? "text-muted-foreground" : "text-foreground")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
