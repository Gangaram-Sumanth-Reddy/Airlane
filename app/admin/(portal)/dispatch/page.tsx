import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, ArrowRight, CarFront, ChartColumn, ChevronLeft, ChevronRight, Clock3, History, List, UserRoundMinus, UserRoundPlus, Zap } from "lucide-react";
import { currentStaff } from "@/lib/admin-auth";
import { dispatchUrl, dispatchViews, readDispatchQuery, type DispatchFilters, type DispatchView } from "@/lib/dispatch-filters";
import { formatStamp, type QueryParams } from "@/lib/operations-filters";
import { bookingView } from "@/lib/platform/booking-view";
import { transaction, Problem } from "@/lib/platform/db";
import { dispatchDetails } from "@/lib/platform/dispatch";
import { dispatchBoard, dispatchEventName, dispatchPageSize } from "@/lib/platform/dispatch-board";
import { can } from "@/lib/platform/modules";
import { ModuleAccess } from "../../operations-ui";
import { ModuleScreen } from "../../module-screen";
import { OverviewHeader } from "../../overview-header";
import { AdvancedFilters } from "../bookings/filters";
import { ActiveTrips, Activity, AssignmentOverview, DispatchMetrics, EmptyList, Panel, RidesTable, ViewAll, type BoardData } from "./dispatch-cards";
import { LiveRefresh } from "./live-refresh";
import layout from "../../dashboard.module.css";
import b from "../bookings/bookings.module.css";
import s from "./dispatch.module.css";

const actions = [["assign", "Assign Driver", UserRoundPlus], ["reassign", "Reassign Driver", ArrowLeftRight], ["release", "Cancel Assignment", UserRoundMinus]] as const;

function Board({ data, filters }: {data: BoardData; filters: DispatchFilters}) {
  const all = (view: DispatchView) => <ViewAll href={dispatchUrl(filters,view)} label={dispatchViews[view].toLowerCase()}/>;
  return <div className={s.board}>
    <div className={s.upper}>
      <Panel className={s.upcomingPanel} title="Upcoming Assignments" count={data.metrics.upcoming} icon={Clock3} action={all("upcoming")}>
        <RidesTable rides={data.upcoming} filters={filters} view="board"/>
      </Panel>
      <Panel title="Active Trips" count={data.metrics.active} icon={CarFront} action={all("active")}>
        <ActiveTrips rides={data.active} filters={filters}/>
      </Panel>
    </div>
    <div className={s.lower}>
      <Panel title="Assignment Overview" icon={ChartColumn}><AssignmentOverview overview={data.overview}/></Panel>
      <Panel title="Quick Actions" icon={Zap}><div className={s.actions}>{actions.map(([view,label,Icon]) =>
        <Link href={dispatchUrl(filters,view)} key={view}><Icon size={15}/>{label}<ChevronRight size={13}/></Link>)}</div></Panel>
      <Panel title="Recent Activity" icon={History} action={all("activity")}><Activity rows={data.activity} filters={filters} view="board"/></Panel>
    </div>
  </div>;
}

function Queue({ data, filters, view }: {data: BoardData; filters: DispatchFilters; view: DispatchView}) {
  const pages = Math.max(1,Math.ceil(data.listTotal / dispatchPageSize));
  const page = filters.page;
  let body;
  if (!data.listTotal) body = <EmptyList>{view === "drivers" ? "No drivers currently available." : "No matching records."}</EmptyList>;
  else if (view === "activity") body = <Activity rows={data.list} filters={filters} view={view}/>;
  else if (view === "drivers") body = <ul className={s.ledger}>{data.list.map(row => <li key={String(row.id)}>
    <span><strong>{row.name}</strong><small>{row.model || "No preferred vehicle"}{row.registration && " · " + row.registration}</small></span><span className={s.onTrip}>Available</span>
  </li>)}</ul>;
  else if (view === "assignments") body = <ul className={s.ledger}>{data.list.map(row => {
    const snap = JSON.parse(String(row.snapshot)) as {name: string; registration: string};
    return <li key={String(row.id)}><Link href={dispatchUrl(filters,view,page,String(row.booking_id))}>
      <span><strong>{row.booking_id} · {row.passenger}</strong><small>{snap.name} · {snap.registration}</small></span>
      <span><strong>{row.released_at ? "Closed" : "Assigned"}</strong><small>{formatStamp(String(row.assigned_at))}</small></span><ArrowRight size={15}/></Link></li>;
  })}</ul>;
  else body = <RidesTable rides={data.list.map(bookingView)} filters={filters} view={view}/>;
  return <Panel className={s.queue} title={dispatchViews[view]} count={data.listTotal} icon={view === "activity" ? History : List}
    action={view !== "all" && <Link href={dispatchUrl(filters,"all")} className={s.link}>All transfers <ArrowRight size={14}/></Link>}>
    {body}
    <footer className={s.pager}><span>{data.listTotal ? ((page-1)*dispatchPageSize+1) + "–" + Math.min(page*dispatchPageSize,data.listTotal) + " of " + data.listTotal : "0 records"}</span>
      <nav aria-label="Dispatch pages">
        {page > 1 && <Link href={dispatchUrl(filters,view,page-1)} aria-label="Previous page"><ChevronLeft size={15}/></Link>}
        <span>Page {page} of {pages}</span>{page < pages && <Link href={dispatchUrl(filters,view,page+1)} aria-label="Next page"><ChevronRight size={15}/></Link>}
      </nav></footer>
  </Panel>;
}

export default async function DispatchPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const actor = await currentStaff();
  if (!actor) return null;
  if (!can(actor,"dispatch")) return <ModuleAccess module="dispatch" actor={actor}/>;
  const query = await searchParams;
  const { view, filters } = readDispatchQuery(query);
  if (typeof query.id === "string" && query.id) {
    const id = query.id;
    const details = await transaction(tx => dispatchDetails(tx,id)).catch(error => {
      if (error instanceof Problem && error.status === 404) notFound();
      throw error;
    });
    const params = new URL(dispatchUrl(filters,view,filters.page,id), "http://localhost").searchParams;
    const events = details.events.map(event => ({...event, label: dispatchEventName(event.kind)}));
    return <div className={layout.dashboard + " " + b.page + " " + s.page} data-dispatch>
      <header className={b.heading}>
        <div><h1>Dispatch Operations</h1><p>Manage the driver and vehicle for this transfer.</p></div>
        <Link className={b.overviewButton} href={dispatchUrl(filters,view,filters.page)}><ArrowLeft size={15}/>Back to dispatch</Link>
      </header>
      <ModuleScreen key={params.toString()} mod="dispatch" data={{ dispatch: {...details, events} }} query={params.toString()}
        mayReadBookings={can(actor,"bookings")} mayChangeDispatch={actor.id !== "bootstrap"}/>
    </div>;
  }
  const data = await dispatchBoard(filters,view);
  const lastPage = Math.max(1,Math.ceil(data.listTotal / dispatchPageSize));
  if (filters.page > lastPage) redirect(dispatchUrl(filters,view,lastPage));
  return <div className={layout.dashboard + " " + b.page + " " + s.page} data-dispatch>
    <OverviewHeader title="Dispatch Operations" description="Manage driver assignments and monitor active trips."
      metrics={<DispatchMetrics filters={filters} data={data}/>}>
      {view === "board"
        ? <Link className={b.overviewButton} href={dispatchUrl(filters,"all")}><List size={15}/>All transfers</Link>
        : <Link className={b.overviewButton} href={dispatchUrl(filters,"board")}><ArrowLeft size={15}/>Dispatch overview</Link>}
      <AdvancedFilters filters={filters} dispatch={{view,driver:filters.driver,drivers:data.drivers}}/><LiveRefresh/>
    </OverviewHeader>
    {view === "board" ? <Board data={data} filters={filters}/> : <Queue data={data} filters={filters} view={view}/>}
  </div>;
}
