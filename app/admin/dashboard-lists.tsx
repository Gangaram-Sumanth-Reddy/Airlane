"use client";

import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CardPage, RankedRoute, RecentBooking } from "@/lib/dashboard-lists";
import type { Range } from "@/lib/dashboard";
import { bookingListUrl, formatDay } from "@/lib/operations-filters";
import s from "./dashboard.module.css";

function place(value: string) {
  if (/kempegowda|bengaluru international airport|bengaluru airport/i.test(value)) {
    const terminal = value.match(/\b(?:terminal\s*|T)([12])\b/i);
    return terminal ? "BLR T" + terminal[1] : "BLR Airport";
  }
  return value.split(",").map(part => part.trim()).find(part => part.length >= 4) || value;
}

function ScrollList<T>({ initial, label, itemKey, children }: {
  initial: CardPage<T>; label: string; itemKey: (item: T) => string; children: (items: T[]) => ReactNode;
}) {
  const [extra, setExtra] = useState<T[]>([]);
  const [next, setNext] = useState(initial.next);
  const [state, setState] = useState<"ready" | "loading" | "error">("ready");
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function loadMore() {
    if (!next || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setState("loading");
    try {
      const response = await fetch(next, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const page: CardPage<T> = await response.json();
      if (controller.signal.aborted) return;
      setExtra(previous => {
        const seen = new Set([...initial.items, ...previous].map(itemKey));
        return [...previous, ...page.items.filter(item => !seen.has(itemKey(item)))];
      });
      setNext(page.next);
      setState("ready");
    } catch {
      if (!controller.signal.aborted) setState("error");
    } finally {
      activeRequest.current = null;
    }
  }
  return <div className={s.listBody} role="region" aria-label={label} tabIndex={0} onScroll={event => {
    const list = event.currentTarget;
    if (state === "ready" && list.scrollHeight - list.clientHeight - list.scrollTop < 70) void loadMore();
  }}>
    {children([...initial.items, ...extra])}
    {next && <div className={s.listMore}>
      {state === "error" && <span role="status">Couldn’t load more records.</span>}
      <button type="button" disabled={state === "loading"} onClick={loadMore}>
        {state === "loading" ? "Loading…" : state === "error" ? "Try again" : "Load more"}
      </button>
    </div>}
  </div>;
}

export function RecentBookingsList({ initial }: { initial: CardPage<RecentBooking> }) {
  if (!initial.items.length) return <div className={s.empty}><CalendarDays size={24}/>No bookings in this date range</div>;
  return <ScrollList key={initial.next} initial={initial} itemKey={row => row.id} label="Recent bookings list">
    {items => <table className={s.table}>
      <thead><tr>{["Booking ID","Passenger","Route","Date & Time","Status"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{items.map(row => <tr key={row.id}>
        <td><Link href={"/admin/bookings/" + encodeURIComponent(row.id)} aria-label={"Open booking " + row.id} title={row.id}>{row.id}</Link></td>
        <td title={row.name}>{row.name}</td>
        <td title={row.pickup + " → " + row.drop}>{place(row.pickup)} → {place(row.drop)}</td>
        <td>{formatDay(row.date, { day: "numeric", month: "short" })}, {row.time}</td>
        <td><span className={s.badge} data-status={row.status}>{row.status}</span></td>
      </tr>)}</tbody>
    </table>}
  </ScrollList>;
}

const routeKey = (route: RankedRoute) => JSON.stringify([route.pickup, route.drop]);

export function TopRoutesList({ initial, range }: { initial: CardPage<RankedRoute>; range: Range }) {
  if (!initial.items.length) return <div className={s.empty}><MapPin size={24}/>No routes booked in this date range</div>;
  return <ScrollList key={initial.next} initial={initial} itemKey={routeKey} label="Top routes list">
    {items => <ol className={s.routes}>
      {items.map((route, i) => <li key={routeKey(route)}>
        <Link href={bookingListUrl({ ...range, pickup: route.pickup, drop: route.drop })} title={route.pickup + " → " + route.drop}>
          <span className={s.rank}>{i + 1}</span>
          <span className={s.routeText}>
            <b>{place(route.pickup)} → {place(route.drop)}</b>
            <i><i style={{width: (100 * route.rides / items[0].rides) + "%"}}/></i>
          </span>
          <small>{route.rides.toLocaleString("en-IN")} {route.rides === 1 ? "booking" : "bookings"}</small>
        </Link>
      </li>)}
    </ol>}
  </ScrollList>;
}
