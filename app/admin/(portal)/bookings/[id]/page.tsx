import { directionsUrl } from "@/lib/platform/directions";
import Link from "next/link";
import { ArrowLeft, ArrowDown, CircleAlert, Clock3, Flag, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { transaction } from "@/lib/platform/db";
import { currentStaff } from "@/lib/admin-auth";
import { can } from "@/lib/platform/modules";
import { getBooking, operationsAttempts } from "@/lib/booking-store";
import { assignmentState, bookingListUrl, fareText, formatDay, formatStamp, readFilters, type QueryParams } from "@/lib/operations-filters";
import { ModuleAccess, Badge, Panel, TripType } from "../../../operations-ui";
import { RefreshButton } from "../../../workspace";
import s from "../../../operations.module.css";

const channels: Record<string,string> = {
  email: "Passenger confirmation email", admin_email: "Staff booking email", whatsapp: "Passenger confirmation WhatsApp",
  driver_whatsapp: "Driver details to passenger · WhatsApp",
};
const outcomes: Record<string,string> = { sent: "Accepted", failed: "Failed", not_configured: "Skipped" };

function Fields({ items }: { items: [string, string][] }) {
  return <dl className={s.fields}>{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>;
}
export default async function BookingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<QueryParams> }) {
  const actor = await currentStaff();
  if (!actor) return null;
  if (!can(actor, "bookings")) return <ModuleAccess module="bookings" actor={actor}/>;
  const { id } = await params;
  const b = await getBooking(id);
  if (!b) notFound();
  const back = bookingListUrl(readFilters(await searchParams));
  const attempts = await operationsAttempts(id);
  const [events,emails]=await transaction(async tx=>Promise.all([tx.rows("SELECT kind,created_at,reason FROM booking_events WHERE booking_id=? ORDER BY revision DESC",[id]),tx.rows("SELECT kind,status,attempts FROM notification_outbox WHERE booking_id=? ORDER BY created_at DESC",[id])]));
  const dispatch=can(actor,"dispatch");
  return <>
    <Link className={s.backLink} href={back}><ArrowLeft size={15}/>Booking records</Link>
    <div className={s.heading}><div><div className={s.detailTitle}><h1>{b.id}</h1><Badge value={b.status}/></div><p>Created {formatStamp(b.createdAt)} IST</p></div><RefreshButton/></div>
    <div className={s.detailGrid}><div className={s.stack}>
      <Panel title="Trip details" action={<TripType trip={b.tripType}/>}>
        <div className={s.itinerary}><div><MapPin size={17}/><span><small>Pickup</small><strong>{b.pickup}</strong></span></div>
          <ArrowDown size={14} className={s.connector}/><div><Flag size={17}/><span><small>Drop-off</small><strong>{b.drop}</strong></span></div></div>
        <a className={s.backLink} target="_blank" rel="noreferrer" href={directionsUrl(b.pickup,b.drop)}>Driving directions</a>
        <Fields items={[["Travel date",formatDay(b.date)],["Pickup time",b.time.slice(0,5) + " IST"],["Airport / terminal",b.airport],["Flight number",b.flight]]}/></Panel>
      <section id="booking-history"><Panel title="Booking history"><div className={s.history}><Clock3 size={17}/><div><strong>Booking created</strong><p>{formatStamp(b.createdAt)} IST</p></div></div>
        {events.length?events.map((e,i)=><p className={s.note} key={i}>{formatStamp(String(e.created_at))} IST · {e.kind} {e.reason}</p>):<p className={s.note}>Detailed history begins with the first recorded dispatch change.</p>}</Panel></section>
      <Panel title="Notification history" sub="Up to 100 recent attempts, newest first">
        {emails.map((e,i)=><p className={s.note} key={i}>{e.kind} email · {e.status} · {e.attempts} attempts</p>)}
        {attempts.length ? <ul className={s.attempts}>{attempts.map(a=><li key={a.id}><div><b>{channels[a.channel] || a.channel}</b><small>{formatStamp(a.created_at)} IST · {a.attempt ? "Attempt " + a.attempt : "No send attempted"}</small></div><Badge value={outcomes[a.status] || a.status}/></li>)}</ul> : !emails.length && <p className={s.note}>No notification attempts have been recorded for this booking.</p>}
        {attempts.length > 0 && <p className={s.note}>Accepted means the provider accepted the request. Skipped means the channel or recipient was unavailable.</p>}</Panel>
    </div><div className={s.stack}>
      <Panel title="Passenger"><Fields items={[["Name",b.name],["Mobile number",b.phone],["Email",b.email]]}/>
        {(!b.phone || !b.email) && <p className={s.warning}><CircleAlert size={15}/>Passenger contact details are incomplete.</p>}</Panel>
      <Panel title="Fare estimate"><div className={s.quote}>{fareText(b.fare)}</div><p className={s.note}>{b.vehicle} · Estimate recorded at booking</p>{b.fareBreakdown && <Fields items={[["Base fare",fareText(b.fareBreakdown.baseFare)],["Airport surcharge",fareText(b.fareBreakdown.airport)],["Night surcharge",fareText(b.fareBreakdown.night)],["Waiting ("+b.fareBreakdown.waitingMinutes+" min)",fareText(b.fareBreakdown.waiting)],["Discount",fareText(b.fareBreakdown.discount)],["Included tax rate",b.taxPercent+"%"]]}/>}</Panel>
      <Panel title="Assignment" action={<Badge value={assignmentState(b)}/>}>
        {dispatch&&<Link className={s.backLink} href={"/admin/dispatch?id="+encodeURIComponent(id)}>Open dispatch</Link>}<Fields items={[["Driver",b.driverName || ""],["Driver mobile",b.driverPhone || ""],["Registration",b.vehicleRegistration || ""],["Vehicle details",b.vehicleDetails || ""]]}/></Panel>
    </div></div>
  </>;
}
