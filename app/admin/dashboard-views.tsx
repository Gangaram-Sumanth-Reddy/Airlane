"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import Link from "next/link";
import Form from "next/form";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatDay, plusDays } from "@/lib/operations-filters";
import type { Range, TrendWindow } from "@/lib/dashboard";
import s from "./dashboard.module.css";

const tabs = ["Overview", "Trends", "Assignments", "Bookings", "Routes"] as const;
export function DashboardViews({ metrics, trends, assignments, bookings, routes }: Record<"metrics" | "trends" | "assignments" | "bookings" | "routes", ReactNode>) {
  const [view, setView] = useState<(typeof tabs)[number]>("Overview");
  return <>
    <div className={s.viewTabs} role="group" aria-label="Dashboard view">
      {tabs.map(tab => <button key={tab} aria-pressed={view === tab} aria-controls={"dashboard-" + tab} onClick={() => setView(tab)}>{tab}</button>)}
    </div>
    <div className={s.grid} data-view={view}>
      {[metrics, trends, assignments, bookings, routes].map((node, i) => <div key={tabs[i]} id={"dashboard-" + tabs[i]} data-panel={tabs[i]}>{node}</div>)}
    </div>
  </>;
}

export function DateRange({ range, today, trend = 7 }: {
  range: Range; today: string; trend?: TrendWindow;
}) {
  const fullLabel = formatDay(range.from) + (range.from !== range.to ? " – " + formatDay(range.to) : "");
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(range.from);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("focusin", dismiss); };
  }, [open]);
  return <div className={s.range} ref={root} onKeyDown={e => {
    if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
  }}>
    <button ref={toggle} className={s.rangeButton} onClick={() => { setFrom(range.from); setOpen(!open); }} aria-label="Select dashboard date range" aria-expanded={open}>
      <CalendarDays size={16}/><span>{fullLabel}</span><ChevronDown size={14}/>
    </button>
    {open && <Form className={s.rangeMenu} action="/admin" scroll={false} onSubmit={() => setOpen(false)}>
      <div className={s.presets}>{[["Today", today, today], ["Next 7 days", today, plusDays(today, 6)], ["Last 30 days", plusDays(today, -29), today]].map(([label, first, last]) =>
        <Link key={label} href={"/admin?" + new URLSearchParams({ trend: String(trend), from: first, to: last })} onClick={() => setOpen(false)}>{label}</Link>)}</div>
      <input type="hidden" name="trend" value={trend}/>
      <label>From<input name="from" type="date" required value={from} onChange={e => setFrom(e.target.value)}/></label>
      <label>Through<input name="to" type="date" required min={from} max={from ? plusDays(from,365) : undefined} defaultValue={range.to}/></label>
      <button className={s.apply}>Apply range</button>
    </Form>}
  </div>;
}
