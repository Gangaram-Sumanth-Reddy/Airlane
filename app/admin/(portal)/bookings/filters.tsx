"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { bookingStatusSchema, tripTypes, vehicleTypes } from "@/lib/booking-schema";
import { bookingListUrl, queues, readFilters, sorts, type BookingFilters } from "@/lib/operations-filters";
import { dispatchUrl, type DispatchView } from "@/lib/dispatch-filters";
import s from "./bookings.module.css";

const choices = [
  { name: "status", label: "Booking status", any: "All statuses", options: bookingStatusSchema.options },
  { name: "vehicle", label: "Vehicle", any: "All vehicles", options: vehicleTypes },
  { name: "trip", label: "Trip type", any: "All trip types", options: tripTypes },
  { name: "assignment", label: "Assignment", any: "Any assignment", options: ["Assigned", "Pending", "Unassigned"] },
  { name: "queue", label: "Queue", any: "", options: queues },
  { name: "sort", label: "Sort by", any: "", options: sorts },
] as const;

type FilterProps = { filters: BookingFilters; dispatch?: { view: DispatchView; driver: string; drivers: {id: string; name: string}[] } };
function FilterPanel({ filters, dispatch, onDismiss }: FilterProps & { onDismiss: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState(filters.date || filters.from);
  const [to, setTo] = useState(filters.date || filters.to);
  const [allDates, setAllDates] = useState(!from && !to);
  const roster = dispatch?.view === "drivers";

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  function dismiss() {
    dialog.current?.close();
    onDismiss();
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const parsed = readFilters({ ...values, scope: "all" });
    const applied = roster ? { ...filters, vehicle: parsed.vehicle, page: 1 } : parsed;
    router.push(dispatch ? dispatchUrl({ ...applied, driver: values.driver || "" }, dispatch.view) : bookingListUrl(applied), { scroll: false });
    dismiss();
  }

  return <dialog ref={dialog} className={s.drawer} aria-labelledby="booking-filters-title"
    onKeyDownCapture={event => {
      if (event.key === "Escape") { event.preventDefault(); dismiss(); }
    }}
    onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => {
      if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) dismiss();
    }}>
    <header className={s.drawerHead}><span><SlidersHorizontal size={19}/></span><h2 id="booking-filters-title">Advanced filters</h2>
      <button type="button" aria-label="Close advanced filters" onClick={dismiss}><X size={20}/></button>
    </header>
    <form className={s.filterForm} onSubmit={apply}>
      <div className={s.filterBody}>
        {!roster && <label>Search bookings<span className={s.searchBox}><Search size={16} aria-hidden="true"/>
          <input name="q" type="search" placeholder="Booking ID, passenger or contact" maxLength={120} defaultValue={filters.q}/></span></label>}
        <fieldset><legend>{roster ? "Driver availability" : "Booking details"}</legend><div className={s.filterGrid}>
          {choices.filter(choice => roster ? choice.name === "vehicle" : !dispatch || (choice.name !== "queue" && choice.name !== "sort")).map(({ name, label, any, options }) => <div className={s.filterChoice} key={name}>
            <label htmlFor={"booking-filter-" + name}>{label}</label>
            <select id={"booking-filter-" + name} name={name} defaultValue={filters[name]}>
              {any && <option value="">{any}</option>}
              {options.map(value => <option key={value}>{value}</option>)}
            </select>
          </div>)}
          {dispatch && <div className={s.filterChoice}><label htmlFor="dispatch-filter-driver">Driver</label><select id="dispatch-filter-driver" name="driver" defaultValue={dispatch.driver}><option value="">All drivers</option>
            {dispatch.drivers.map(driver => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
          </select></div>}
        </div></fieldset>
        {!roster && <><fieldset><legend>Travel dates</legend>
          <label className={s.check}><input type="checkbox" checked={allDates} onChange={event => setAllDates(event.target.checked)}/>All dates</label>
          {!allDates && <div className={s.filterGrid}>
            <label>From<input type="date" name="from" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)}/></label>
            <label>Through<input type="date" name="to" value={to} min={from || undefined} onChange={event => setTo(event.target.value)}/></label>
          </div>}
        </fieldset>
        <fieldset><legend>Route</legend><div className={s.routeFields}>
          <label>Pickup<input name="pickup" placeholder="Exact pickup location" maxLength={240} defaultValue={filters.pickup}/></label>
          <label>Drop-off<input name="drop" placeholder="Exact drop-off location" maxLength={240} defaultValue={filters.drop}/></label>
        </div></fieldset></>}
      </div>
      <footer className={s.filterFoot}><button className={s.overviewButton} type="button" onClick={dismiss}>Cancel</button><button className={s.export} type="submit">Apply filters</button></footer>
    </form>
  </dialog>;
}

export function AdvancedFilters({ filters, dispatch }: FilterProps) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={s.filterButton} title="Advanced filters" aria-label="Advanced filters" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen(true)}><SlidersHorizontal size={18}/></button>
    {open && <FilterPanel filters={filters} dispatch={dispatch} onDismiss={() => setOpen(false)}/>}
  </>;
}
