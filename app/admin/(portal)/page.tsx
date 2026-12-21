import {transaction} from "@/lib/platform/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Zap } from "lucide-react";
import { currentStaff } from "@/lib/admin-auth";
import { dashboardData, dashboardPeriod, trendWindows, type Range } from "@/lib/dashboard";
import { bookingListUrl, formatDay, serviceNow, type BookingFilters, type QueryParams } from "@/lib/operations-filters";
import { can, modules } from "@/lib/platform/modules";
import { BookingMetrics } from "../booking-metrics";
import { BookingTrendChart } from "../booking-trend-chart";
import { RecentBookingsList, TopRoutesList } from "../dashboard-lists";
import { DashboardViews, DateRange } from "../dashboard-views";
import { ModuleAccess } from "../operations-ui";
import s from "../dashboard.module.css";

const count = (n: number) => n.toLocaleString("en-IN");
const shortDate = (date: string) => formatDay(date, { day: "numeric", month: "short" });
const bookUrl = (range: Range, extra: Partial<BookingFilters> = {}) => bookingListUrl({ ...range, ...extra });

export default async function Dashboard({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const actor = await currentStaff();
  if (!actor) return null;
  const query = await searchParams;
  if (!can(actor, "dashboard")) {
    if (query.view === "dashboard") return <ModuleAccess module="dashboard" actor={actor}/>;
    const first = modules.find(m => can(actor,m[0]));
    if (!first) return <ModuleAccess module="dashboard" actor={actor}/>;
    redirect("/admin/" + first[0]);
  }
  const clock = serviceNow();
  const [preference]=await transaction(tx=>tx.rows("SELECT value FROM settings WHERE id='dashboard_days'"));
  const { range, trend, valid } = dashboardPeriod(query, clock.date,Number(preference?.value||7));
  if (!valid) return <div className={s.dashboard}><h1>Dashboard</h1><p>Select a date range of up to 366 days, with the start date first.</p><Link className={s.link} href="/admin">Reset date range</Link></div>;
  const data = await dashboardData(range, trend, clock);
  const { current, previous } = data;
  const assignments = [
    { name: "Assigned", n: current.assigned, title: "Active rides with complete driver and vehicle details" },
    { name: "Pending", n: current.pending, title: "Active rides with partial driver or vehicle details" },
    { name: "Unassigned", n: current.unassigned, title: "Active rides without driver or vehicle details" },
  ] as const;
  const active = current.assigned + current.pending + current.unassigned;
  const priorActive = previous.assigned + previous.pending + previous.unassigned;
  const rate = active ? current.assigned * 100 / active : 0;
  const pendingEnd = active ? (current.assigned + current.pending) * 100 / active : 0;
  const pointChange = priorActive ? Math.round(rate - previous.assigned * 100 / priorActive) : 0;
  return <div className={s.dashboard} data-dashboard>
    <header className={s.heading}><div><h1>Dashboard</h1><p>Welcome back! Here’s what’s happening with Airlane today.</p></div>
      <DateRange key={range.from + range.to} range={range} trend={trend} today={clock.date}/></header>
    <DashboardViews metrics={<BookingMetrics range={range} {...data}/>}
    trends={<section className={s.panel}>
      <header className={s.panelHead}><div><h2>Booking Trends</h2><p>{trend} service days ending {shortDate(range.to)}</p></div>
        <nav className={s.periods} aria-label="Booking trend period">{trendWindows.map(n => <Link key={n} scroll={false} aria-current={n === trend ? "page" : undefined}
          href={"/admin?" + new URLSearchParams({ ...range, trend: String(n) })}>{n}D</Link>)}</nav></header>
      <BookingTrendChart key={range.to + "-" + trend} buckets={data.trend.map(({ from, to, total, completed }) => ({ from, to, total, completed }))}/>
    </section>}
    assignments={<section className={s.panel}>
      <header className={s.panelHead}><div><h2>Assignment Overview</h2><p>Driver coverage for active rides</p></div>
        <span className={s.flag} data-covered={active > 0 && rate === 100}><i/>{!active ? "No rides" : rate === 100 ? "On track" : "Open rides"}</span></header>
      <div className={s.assignment}>
        <Link className={s.ring} href={bookUrl(range,{assignment:"Assigned"})} aria-label={"View assigned rides, " + Math.round(rate) + "% coverage"} style={{
          background: active ? "conic-gradient(#326bff 0 " + rate + "%,#ff8419 " + rate + "% " + pendingEnd + "%,#c3c9da " + pendingEnd + "% 100%)" : "#e6e9f1"
        }}><span><b>{active ? Math.round(rate) + "%" : "—"}</b>Assigned</span></Link>
        <div className={s.assignmentList}>{assignments.map(({name,n,title}) => <Link key={name} href={bookUrl(range,{assignment:name})} title={title}><i data-state={name}/><span>{name}</span><b>{count(n)}</b></Link>)}</div>
      </div>
      <div className={s.insight}><Zap size={17}/><span>{!active ? "No active rides in this period" : priorActive ? (pointChange > 0 ? "+" : "") + pointChange + " percentage points vs. the previous period" : count(current.assigned) + " of " + count(active) + " active rides assigned"}</span></div>
    </section>}
    bookings={<section className={s.panel}>
      <header className={s.panelHead}><h2>Recent Bookings</h2><Link className={s.link} href={bookUrl(range,{sort:"Newest booking"})}>View all <ArrowRight size={14}/></Link></header>
      <RecentBookingsList key={range.from + range.to} initial={data.recent}/>
    </section>}
    routes={<section className={s.panel}>
      <header className={s.panelHead}><div><h2>Top Routes</h2><p>Most booked routes in this period</p></div>
        <Link className={s.link} href={can(actor,"reports") ? "/admin/reports?" + new URLSearchParams({...range,kind:"routes"}) : bookUrl(range)}>{can(actor,"reports") ? "View details" : "View bookings"} <ArrowRight size={14}/></Link></header>
      <TopRoutesList key={range.from + range.to} initial={data.routes} range={range}/>
    </section>}/>
  </div>;
}
