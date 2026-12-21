"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, CarFront, ClipboardList, Clock3, History, Mail, Pencil, Phone, Plane, UserRound, X } from "lucide-react";
import type { BookingDetails } from "@/lib/booking-store";
import { fareText, formatDay, formatStamp } from "@/lib/operations-filters";
import { closeToList } from "./booking-row-link";
import s from "./bookings.module.css";

type Mode = "edit" | "schedule" | "cancel";
const actionLabels = { edit: "Edit booking", schedule: "Reschedule", cancel: "Cancel booking" };
export function BookingDrawer({ data, id, returnUrl, selectedUrl, historyUrl, canDispatch, canChange, canViewProfile }: {
  data: BookingDetails | null; id: string; returnUrl: string; selectedUrl: string; historyUrl: string;
  canDispatch: boolean; canChange: boolean; canViewProfile: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null);
  const [saving, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = saving || refreshing;
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    closeButton.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
      document.getElementById("open-" + id)?.focus({ preventScroll: true });
    };
  }, [id]);
  useEffect(() => {
    if (mode) {
      content.current?.scrollTo(0, 0);
      content.current?.querySelector<HTMLElement>("input, textarea, a")?.focus({ preventScroll: true });
    }
  }, [mode]);
  function close() {
    if (busy) return;
    if (closeToList(selectedUrl)) router.back();
    else router.replace(returnUrl, { scroll: false });
  }
  function backToDetails() {
    setMode(null);
    setError("");
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const b = data?.booking;
  const assigned = Boolean(b && (b.status === "Assigned" || b.driverName || b.driverPhone || b.vehicleRegistration));
  const active = b?.status === "Confirmed" || b?.status === "Assigned" || b?.status === "In progress";
  const address = b?.tripType === "Airport Pickup" ? b.drop : b?.pickup;
  const dispatchUrl = "/admin/dispatch?id=" + encodeURIComponent(id);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !mode || busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/operations/dispatch", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking: id, revision: data.revision, action: mode === "cancel" ? "cancel" : "update", reason: fields.get("reason"),
          ...(mode === "cancel" ? {} : { date: fields.get("date") || data.booking.date, time: fields.get("time") || data.booking.time, location: fields.get("location") || address }) }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "The booking could not be updated.");
      }
      setNotice(mode === "cancel" ? "Booking cancelled." : mode === "schedule" ? "Pickup rescheduled." : "Trip details updated.");
      setMode(null);
      startRefresh(() => router.refresh());
      closeButton.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <dialog ref={dialog} aria-labelledby="booking-drawer-title" className={s.drawer}
    onCancel={e => { e.preventDefault(); if (!busy) { if (mode) backToDetails(); else close(); } }}
    onClick={e => { if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left) close(); }}>
    <header className={s.drawerHead}><span><ClipboardList size={20}/></span><h2 id="booking-drawer-title">Booking Details</h2>
      <button ref={closeButton} disabled={busy} onClick={close} aria-label="Close booking details"><X size={20}/></button></header>
    <div className={s.drawerBody} ref={content}>
      {!data || !b ? <p role="status">This booking could not be found.</p> : <>
        <div className={s.identity}><span className={s.status} data-status={b.status}>{b.status}</span><div><small>Booking ID</small><strong>{b.id}</strong></div></div>
        {notice && !mode && <p className={s.notice} role="status">{notice}</p>}
        {mode ? <section className={s.detailCard}><h3>{actionLabels[mode]}</h3>
          {mode !== "cancel" && assigned ? <><p className={s.hint}>Release the driver and vehicle in Dispatch before changing this trip.</p><Link className={s.inlineLink} href={dispatchUrl}>Open Dispatch <ArrowRight size={14}/></Link></> :
          <form id="booking-action" className={s.actionForm} onSubmit={save}>
            {mode === "edit" && <label>{b.tripType === "Airport Pickup" ? "Drop-off address" : "Pickup address"}<input name="location" required minLength={3} maxLength={240} defaultValue={address}/></label>}
            {mode !== "cancel" && <div className={s.fieldsPair}>
              <label>Travel date<input name="date" type="date" required defaultValue={b.date}/></label>
              <label>Pickup time (IST)<input name="time" type="time" required defaultValue={b.time}/></label></div>}
            {mode === "cancel" && <p className={s.hint}>Cancelling closes this booking and releases its driver and vehicle.</p>}
            <label>Reason for {mode === "cancel" ? "cancellation" : "change"}<textarea name="reason" required minLength={3} maxLength={500} rows={3}/></label>
            {error && <p className={s.error} role="alert">{error}</p>}
          </form>}
        </section> : <>
          <section className={s.passengerCard} aria-label="Passenger">
            <span className={s.initials} aria-hidden="true">{b.name.trim().split(/\s+/).slice(0,2).map(n => n[0]).join("").toUpperCase()}</span>
            <div className={s.passengerInfo}><div className={s.nameLine}><h3>{b.name}</h3>{canViewProfile && data.passengerId && <Link className={s.smallLink} href={"/admin/passengers?id=" + encodeURIComponent(data.passengerId)}>View profile</Link>}</div>
              <div><Phone size={14}/>{b.phone ? <a href={"tel:" + b.phone}>{b.phone}</a> : "No mobile on file"}</div>
              <div><Mail size={14}/>{b.email ? <a href={"mailto:" + b.email}>{b.email}</a> : "No email on file"}</div></div>
          </section>
          <section className={s.detailCard}><h3><Plane size={16}/>Trip Details</h3><dl className={s.tripFields}>
            <div><dt>Pickup location</dt><dd>{b.pickup}</dd></div><div><dt>Drop location</dt><dd>{b.drop}</dd></div>
            <div><dt><CalendarDays/>Travel date</dt><dd>{formatDay(b.date)}</dd></div><div><dt><Clock3/>Travel time</dt><dd>{b.time} IST</dd></div>
            <div><dt><CarFront/>Vehicle category</dt><dd>{b.vehicle}</dd></div><div><dt>Estimated fare</dt><dd>{fareText(b.fare)}</dd></div>
            {b.flight && <div><dt>Flight number</dt><dd>{b.flight}</dd></div>}
          </dl></section>
          <section className={s.detailCard}><div className={s.cardTitle}><h3><UserRound size={16}/>Driver &amp; Vehicle</h3>
            {canDispatch && active && <Link className={s.inlineLink} href={dispatchUrl}>Dispatch <ArrowRight size={13}/></Link>}</div>
            <div className={s.driverGrid}><div>{b.driverName ? <><strong>{b.driverName}</strong>{b.driverPhone && <a href={"tel:" + b.driverPhone}>{b.driverPhone}</a>}</> :
              <span>{active ? "Awaiting driver assignment" : "No driver on record"}</span>}</div>
              <div><Image src={"/images/vehicles/" + b.vehicle.toLowerCase().replaceAll(" ", "-") + ".png"} alt="" width={94} height={45}/><strong>{b.vehicleRegistration || b.vehicle}</strong><small>{b.vehicleDetails || (b.vehicleRegistration ? b.vehicle : "Requested vehicle")}</small></div></div>
          </section>
          <section className={s.detailCard}><div className={s.cardTitle}><h3><History size={16}/>Booking Timeline</h3><Link className={s.inlineLink} href={historyUrl}>View full history <ArrowRight size={13}/></Link></div>
            <ol className={s.timeline}>{data.timeline.map((item,i) => <li key={i}><span>{item.label}</span><time dateTime={item.at}>{formatStamp(item.at)}</time></li>)}</ol>
          </section>
        </>}
      </>}
    </div>
    {b && <footer className={s.drawerFoot}>
      {mode ? <><button disabled={busy} onClick={backToDetails}>Back</button>
        {(mode === "cancel" || !assigned) && <button form="booking-action" type="submit" className={mode === "cancel" ? s.danger : s.primary} disabled={busy}>{busy ? "Saving…" : mode === "cancel" ? "Confirm cancellation" : "Save changes"}</button>}</> :
        canChange && active ? <>{(["edit","schedule","cancel"] as const).filter(m => b.status !== "In progress" || m === "cancel").map(m =>
          <button key={m} disabled={busy} className={m === "cancel" ? s.primary : undefined} onClick={e => { trigger.current = e.currentTarget; setError(""); setMode(m); }}>
            {m === "edit" && <Pencil size={14}/>} {m === "schedule" && <CalendarDays size={14}/>} {actionLabels[m]}</button>)}</> :
          <Link className={s.inlineLink} href={historyUrl}>View booking history <ArrowRight size={14}/></Link>}
    </footer>}
  </dialog>;
}
