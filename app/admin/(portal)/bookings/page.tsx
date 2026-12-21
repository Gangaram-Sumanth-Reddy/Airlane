import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CarFront, ChevronLeft, ChevronRight, PlaneLanding, PlaneTakeoff } from "lucide-react";
import { currentStaff } from "@/lib/admin-auth";
import { can } from "@/lib/platform/modules";
import { bookingDetails, searchOperationsBookings } from "@/lib/booking-store";
import { bookingSummary, dashboardPeriod } from "@/lib/dashboard";
import { bookingListUrl, fareText, formatDay, stopName, queryString, readFilters, serviceNow, type BookingFilters, type QueryParams } from "@/lib/operations-filters";
import { BookingMetrics } from "../../booking-metrics";
import { Empty, ModuleAccess } from "../../operations-ui";
import { BookingDrawer } from "./details-drawer";
import { BookingRowLink } from "./booking-row-link";
import { BookingHeader } from "./booking-header";
import { AdvancedFilters } from "./filters";
import d from "../../dashboard.module.css";
import s from "./bookings.module.css";

const perPage = 15;
const columns = [
  ["Booking ID", "11%"], ["Passenger", "9%"], ["Contact", "10.5%"], ["Pickup → Drop", "13%"],
  ["Trip Type", "104px"], ["Date & Time", "8%"], ["Vehicle", "87px"], ["Fare", "6%"],
  ["Status", "8.5%"], ["Driver", "auto"], ["Actions", "76px"],
] as const;
const tabs = ["All", "Upcoming", "In progress", "Completed", "Cancelled"] as const;
function drawerUrl(filters: BookingFilters, id: string) {
  const params = new URLSearchParams(queryString(filters));
  params.set("selected", id);
  return "/admin/bookings?" + params;
}
export default async function BookingsPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const actor = await currentStaff();
  if (!actor) return null;
  if (!can(actor, "bookings")) return <ModuleAccess module="bookings" actor={actor}/>;
  const query = await searchParams;
  const now = serviceNow();
  const parsed = readFilters(query);
  const f = queryString(parsed) ? parsed : { ...parsed, ...dashboardPeriod({}, now.date).range };
  const id = typeof query.selected === "string" ? query.selected.slice(0, 64) : "";
  const period = dashboardPeriod({ from: f.from, to: f.to, date: f.date }, now.date);
  const range = period.valid ? period.range : dashboardPeriod({}, now.date).range;
  const [{ bookings, total }, summary, detail] = await Promise.all([
    searchOperationsBookings(f, perPage, now), bookingSummary(range, now), id ? bookingDetails(id) : null,
  ]);
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (f.page > pages) {
    const corrected = { ...f, page: pages };
    redirect(id ? drawerUrl(corrected, id) : bookingListUrl(corrected));
  }
  const startPage = Math.max(1, Math.min(f.page - 2, pages - 4));
  const pageNumbers = Array.from({ length: Math.min(5, pages) }, (_, i) => startPage + i);
  const listUrl = bookingListUrl(f);
  const dispatch = can(actor, "dispatch");

  return <div className={d.dashboard + " " + s.page} data-bookings>
    <BookingHeader filters={f} metrics={<BookingMetrics range={range} {...summary}/>}/>
    <section className={s.records} aria-labelledby="bookings-title"><div className={s.recordsHead}>
      <h2 id="bookings-title">Bookings (<small>{total.toLocaleString("en-IN")}</small>)</h2>
      <nav aria-label="Booking queues" className={s.tabs}>{(tabs.some(tab => tab === f.queue) ? tabs : [...tabs, f.queue]).map(tab =>
        <Link key={tab} scroll={false} href={bookingListUrl({ ...f, queue: tab, page: 1 })} aria-current={tab === f.queue ? "page" : undefined}>{tab === "In progress" ? "In Progress" : tab}</Link>)}</nav>
      <AdvancedFilters filters={f}/>
      </div>
      <div className={s.tableWrap}><table className={s.table} aria-label="Booking records"><colgroup>
        {columns.map(([label, width]) => <col key={label} style={{width}}/>)}
      </colgroup><thead><tr>{columns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{bookings.map(b => {
        const href = drawerUrl(f,b.id);
        const TripIcon = b.tripType === "Airport Pickup" ? PlaneLanding : PlaneTakeoff;
        return <tr key={b.id} data-selected={id === b.id || undefined}>
          <td><BookingRowLink id={"open-" + b.id} className={s.rowLink} href={href} aria-label={"View booking " + b.id}>{b.id}</BookingRowLink><small className={s.mobileOnly}>{b.name}</small></td>
          <td className={s.name}>{b.name}</td><td>{b.phone || "—"}</td>
          <td><span className={s.routeText} title={b.pickup + " → " + b.drop}>{stopName(b.pickup)} → {stopName(b.drop)}</span></td>
          <td><span className={s.tripType}><TripIcon size={14} aria-hidden="true"/>{b.tripType}</span></td>
          <td>{formatDay(b.date, {day:"numeric",month:"short"})}<small>{b.time} IST</small></td>
          <td><span className={s.cellIcon}><CarFront size={14}/>{b.vehicle}</span></td><td>{fareText(b.fare)}</td>
          <td><span className={s.status} data-status={b.status}>{b.status}</span></td>
          <td>{b.driverName ? <span className={s.driverCell}><i>{b.driverName.trim()[0]}</i>{b.driverName}</span> : <span aria-label="No driver recorded">—</span>}</td>
          <td><BookingRowLink className={s.rowAction} href={href} aria-label={"Open booking details for " + b.id}><ArrowRight size={16} aria-hidden="true"/></BookingRowLink></td>
        </tr>;
      })}</tbody></table>
      {bookings.length === 0 && <div className={s.emptyState}><Empty title="No matching bookings"/></div>}
      </div>
      <footer className={s.pagination}><span>{total ? "Showing " + ((f.page-1)*perPage+1) + "–" + Math.min(f.page*perPage,total) + " of " + total.toLocaleString("en-IN") + " bookings" : "0 bookings"}</span>
        <nav aria-label="Booking pages">{f.page > 1 ? <Link scroll={false} aria-label="Previous page" href={bookingListUrl({...f,page:f.page-1})}><ChevronLeft size={15}/></Link> : <button aria-label="Previous page" disabled><ChevronLeft size={15}/></button>}
          {pageNumbers.map(n => <Link scroll={false} key={n} aria-label={"Page " + n} aria-current={f.page === n ? "page" : undefined} href={bookingListUrl({...f,page:n})}>{n}</Link>)}
          {f.page < pages ? <Link scroll={false} aria-label="Next page" href={bookingListUrl({...f,page:f.page+1})}><ChevronRight size={15}/></Link> : <button disabled aria-label="Next page"><ChevronRight size={15}/></button>}</nav>
      </footer>
    </section>
    {id && <BookingDrawer key={id} id={id} data={detail} selectedUrl={drawerUrl(f,id)} returnUrl={listUrl} historyUrl={"/admin/bookings/" + encodeURIComponent(id) + queryString(f) + "#booking-history"}
      canDispatch={dispatch} canChange={dispatch && actor.id !== "bootstrap"} canViewProfile={can(actor, "passengers")}/>}
  </div>;
}
