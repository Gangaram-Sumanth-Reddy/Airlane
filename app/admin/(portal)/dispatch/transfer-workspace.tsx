"use client";

import { useState, type ReactNode } from "react";
import { ExternalLink, History, MapPin, Route } from "lucide-react";
import { BookedVehicle } from "@/app/booked-vehicle";
import { WhatsAppMark } from "@/app/brand-mark";
import { formatDay, formatStamp } from "@/lib/operations-filters";
import { directionsUrl } from "@/lib/platform/directions";
import type { dispatchDetails } from "@/lib/platform/dispatch";
import { Badge } from "../../operations-ui";
import s from "./transfer-workspace.module.css";

type Transfer = Awaited<ReturnType<typeof dispatchDetails>>;
const sections = [
  { id: "details", label: "Transfer details", shortLabel: "Details", icon: <Route size={15} aria-hidden="true"/> },
  { id: "messages", label: "Driver WhatsApp", shortLabel: "WhatsApp", icon: <WhatsAppMark className={s.whatsappMark}/> },
  { id: "history", label: "History", shortLabel: "History", icon: <History size={15} aria-hidden="true"/> },
] as const;

function TripDetails({ data }: { data: Transfer }) {
  const { booking } = data;
  const reservationEnd = data.assignments.find(item => !item.released_at)?.end_at || data.end;
  return <section className={s.section} aria-label="Trip details">
    <header className={s.tripHeading}><h3>Trip details</h3><span>{booking.trip_type}</span></header>
    <dl className={s.stops}>
      <div><dt>Pickup</dt><dd>{booking.pickup}</dd></div>
      <div><dt>Drop-off</dt><dd>{booking.drop_location}</dd></div>
    </dl>
    <a className={s.directions} target="_blank" rel="noreferrer" href={directionsUrl(String(booking.pickup),String(booking.drop_location))}>
      <MapPin size={14}/>Driving directions<ExternalLink size={12}/>
    </a>
    <BookedVehicle booking={{
      vehicle: String(booking.vehicle || ""),
      vehicleDetails: String(booking.vehicle_details || ""),
      vehicleRegistration: String(booking.vehicle_registration || ""),
    }}/>
    <dl className={s.facts}>
      <div><dt>Driver</dt><dd>{booking.driver_name || "Unassigned"}</dd></div>
      <div><dt>Reservation ends</dt><dd>{formatStamp(String(reservationEnd))} IST</dd></div>
    </dl>
  </section>;
}

function TransferHistory({ data }: { data: Transfer }) {
  return <div className={s.columns}>
    <section className={s.section}><h3>Assignment history</h3>
      {data.assignments.length ? <ol className={s.history}>{data.assignments.map(item => {
        const snapshot = JSON.parse(String(item.snapshot)) as {name: string; registration: string};
        return <li key={String(item.id)}>
          <strong>{snapshot.name} · {snapshot.registration}</strong>
          <p>Assigned by {item.assigned_by} · {formatStamp(String(item.assigned_at))} IST</p>
          <p>Reserved from {formatStamp(String(item.start_at))} to {formatStamp(String(item.end_at))} IST</p>
          {item.released_at && <p>Released {formatStamp(String(item.released_at))} IST{item.release_reason && " · " + item.release_reason}</p>}
        </li>;
      })}</ol> : <p className={s.note}>No assignments recorded.</p>}
    </section>
    <section className={s.section}><h3>Booking events</h3>
      {data.events.length ? <ol className={s.history}>{data.events.map(event => <li key={String(event.revision)}>
        <strong>{event.label || event.kind}</strong><p>{formatStamp(String(event.created_at))} IST · {event.actor} · Revision {event.revision}</p>
        {event.reason && <p>{event.reason}</p>}
      </li>)}</ol> : <p className={s.note}>No booking events recorded.</p>}
    </section>
  </div>;
}

export function TransferWorkspace({ data, children }: { data: Transfer; children: ReactNode }) {
  const [section, setSection] = useState<(typeof sections)[number]["id"]>("details");
  const { booking } = data;
  const status = booking.trip_started_at && booking.status === "Assigned" ? "In progress" : String(booking.status);
  return <section className={s.workspace} aria-label="Transfer workspace">
    <header className={s.header}>
      <div className={s.identity}>
        <div><h2>{booking.id}</h2><Badge value={status}/></div>
        <p>{booking.name || "Guest passenger"} · {formatDay(String(booking.date))} · {String(booking.time).slice(0,5)} IST</p>
      </div>
      <div role="group" aria-label="Transfer sections" className={s.switcher}>
        {sections.map(({id,label,shortLabel,icon}) => <button key={id} type="button" aria-label={label} aria-pressed={section === id} onClick={() => setSection(id)}>
          {icon}<span className={s.fullLabel}>{label}</span><span className={s.shortLabel}>{shortLabel}</span></button>)}
      </div>
    </header>
    <div className={s.body} hidden={section !== "details"} role="region" aria-label="Transfer details" tabIndex={0}>
      <div className={s.columns}>
        <TripDetails data={data}/>
        <section className={s.section + " " + s.manage}><h3>Manage transfer</h3>{children}</section>
      </div>
    </div>
    {section === "messages" && <div className={s.body} role="region" aria-label="Driver WhatsApp" tabIndex={0}>
      <section className={s.section + " " + s.messageSection}>
        <h3>Driver WhatsApp</h3>
        {data.messages.length ? <><p className={s.note}>Review the message before opening WhatsApp.</p>
          <div className={s.messages}>{data.messages.map(message => <article key={message.href}>
            <h4>{message.label}</h4><p>{message.message}</p>
            <a className={s.whatsappButton} aria-label={"Open WhatsApp · " + message.label} href={message.href} onClick={()=>{void fetch("/api/operations/dispatch/whatsapp",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({booking:booking.id})}).catch(()=>{});}} target="_blank" rel="noreferrer">
              <WhatsAppMark className={s.whatsappMark}/>Open WhatsApp<ExternalLink size={13} aria-hidden="true"/>
            </a>
          </article>)}</div></> : <p className={s.note}>No driver messages for this transfer.</p>}
      </section>
    </div>}
    {section === "history" && <div className={s.body} role="region" aria-label="History" tabIndex={0}><TransferHistory data={data}/></div>}
  </section>;
}
