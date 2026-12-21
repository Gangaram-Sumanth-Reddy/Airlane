import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CarFront, Check, Clock3, PlaneTakeoff, UsersRound, type LucideIcon } from "lucide-react";
import type { Booking } from "@/lib/booking-schema";
import type { DispatchFilters, DispatchView } from "@/lib/dispatch-filters";
import { dispatchUrl } from "@/lib/dispatch-filters";
import { formatDay, formatStamp, stopName } from "@/lib/operations-filters";
import { dispatchEventName, type dispatchBoard } from "@/lib/platform/dispatch-board";
import type { Row } from "@/lib/platform/db";
import k from "../../dashboard.module.css";
import b from "../bookings/bookings.module.css";
import s from "./dispatch.module.css";

export type BoardData = Awaited<ReturnType<typeof dispatchBoard>>;
export function DispatchMetrics({ data, filters }: {data: BoardData; filters: DispatchFilters}) {
  const metrics = [
    ["drivers", "Available Drivers", "On shift now", CarFront, "total"],
    ["active", "Active Trips", "Trips underway", Check, "completed"],
    ["upcoming", "Upcoming Assignments", "Scheduled transfers", Clock3, "upcoming"],
    ["assignments", "Total Assignments", "Recorded assignments", UsersRound, "assignments"],
  ] as const;
  return <div className={k.metrics}>{metrics.map(([view, label, hint, Icon, tone]) =>
    <Link key={view} href={dispatchUrl(filters,view)} className={k.metric + " " + s.kpi} data-kind={tone}>
      <span className={k.metricIcon}><Icon size={24}/></span><div className={k.metricBody}>
        <span>{label}</span><strong>{data.metrics[view].toLocaleString("en-IN")}</strong><small>{hint}</small>
      </div><ArrowRight className={s.kpiArrow} size={15}/>
    </Link>)}</div>;
}

export function Panel({ title, count, icon: Icon, action, children, className = "" }: {
  title: string; count?: number; icon: LucideIcon; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={s.panel + " " + className} aria-label={title}><header className={s.panelTitle}>
    <h2><Icon size={17}/>{title}{count !== undefined && <small>{count.toLocaleString("en-IN")}</small>}</h2>
    {action}
  </header>{children}</section>;
}
export function ViewAll({ href, label }: {href: string; label: string}) {
  return <Link className={s.link} href={href} aria-label={"View all " + label}>View all <ArrowRight size={13}/></Link>;
}
export function EmptyList({ children, illustration = false }: {children: ReactNode; illustration?: boolean}) {
  return illustration
    ? <div className={s.transferEmpty} role="status"><span className={s.transferEmptyArt} aria-hidden="true"><PlaneTakeoff size={27}/><i/></span><span>{children}</span></div>
    : <p className={s.empty}>{children}</p>;
}

type RidesProps = { rides: Booking[]; filters: DispatchFilters; view: DispatchView };
export function RidesTable({ rides, filters, view }: RidesProps) {
  if (!rides.length) return <EmptyList illustration>No matching transfers.</EmptyList>;
  return <div className={s.tableWrap}><table className={s.rides} aria-label="Dispatch transfers">
    <thead><tr>{["Time", "Booking ID", "Passenger", "Pickup → Drop", "Vehicle", "Driver", "Status", "Actions"].map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead>
    <tbody>{rides.map(ride => {
      const href = dispatchUrl(filters, view, filters.page, ride.id);
      return <tr key={ride.id}>
        <td><strong>{ride.time}</strong><small>{formatDay(ride.date,{day:"numeric",month:"short"})}</small></td>
        <td><Link className={s.record} href={href}>{ride.id}</Link><small className={s.mobileName}>{ride.name}</small></td>
        <td>{ride.name}</td><td title={ride.pickup + " → " + ride.drop}>{stopName(ride.pickup)} → {stopName(ride.drop)}</td>
        <td>{ride.vehicle}</td><td>{ride.driverName || "Unassigned"}</td>
        <td><span className={b.status} data-status={ride.status}>{ride.status}</span></td>
        <td><Link className={b.rowAction} href={href} aria-label={"Open transfer " + ride.id}><ArrowRight size={15}/></Link></td>
      </tr>;
    })}</tbody></table></div>;
}

export function ActiveTrips({ rides, filters }: Omit<RidesProps, "view">) {
  if (!rides.length) return <EmptyList>No active trips match these filters.</EmptyList>;
  return <ul className={s.tripList}>{rides.map(ride =>
    <li key={ride.id}><Link href={dispatchUrl(filters, "board", 1, ride.id)}>
      <span className={s.avatar}>{ride.name.split(/\s+/).slice(0,2).map(n => n[0]).join("")}</span>
      <span className={s.tripName}><strong>{ride.name}</strong><small>{ride.id} · {ride.vehicle}</small></span>
      <span className={s.onTrip}>On trip</span><ArrowRight size={13}/>
    </Link></li>)}</ul>;
}

export function Activity({ rows, filters, view }: { rows: Row[]; filters: DispatchFilters; view: DispatchView }) {
  if (!rows.length) return <EmptyList>No dispatch activity for these transfers.</EmptyList>;
  return <ul className={s.activity}>{rows.map(row => <li key={String(row.id)}>
    <Link href={dispatchUrl(filters, view, filters.page, String(row.booking_id))}>
      <i data-event={row.kind}/><span><strong>{dispatchEventName(row.kind)}</strong><small>{row.booking_id}</small></span>
      <time dateTime={String(row.created_at)}>{formatStamp(String(row.created_at))}</time>
    </Link></li>)}</ul>;
}

export function AssignmentOverview({ overview: o }: {overview: BoardData["overview"]}) {
  const rate = (n: number, total: number) => total ? Math.round(n / total * 100) : null;
  const coverage = rate(o.covered,o.open), punctuality = rate(o.onTime,o.pickups);
  const figures = [
    { label: "Assignment rate", value: coverage === null ? "—" : coverage + "%", note: o.covered + " of " + o.open + " open rides", percent: coverage },
    { label: "Avg. assignment time", value: o.minutes === null ? "—" : o.minutes + " min", note: "Booking to first assignment", percent: null },
    { label: "On-time pickups", value: punctuality === null ? "—" : punctuality + "%", note: o.onTime + " of " + o.pickups + " recorded starts", percent: punctuality },
  ];
  return <div className={s.figures}>{figures.map(f => <div key={f.label}><strong>{f.value}</strong><span>{f.label}</span>
    <small>{f.note}</small>{f.percent !== null && <i><b style={{width: f.percent + "%"}}/></i>}</div>)}</div>;
}
