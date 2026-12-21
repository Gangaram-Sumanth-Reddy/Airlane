import Link from "next/link";
import { ArrowRight, Inbox, LockKeyhole, PlaneLanding, PlaneTakeoff } from "lucide-react";
import type { Booking } from "@/lib/booking-schema";
import type { ReactNode } from "react";
import { can, modules, type Actor, type Module } from "@/lib/platform/modules";
import s from "./operations.module.css";

export function Heading({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className={s.heading}><div><h1>{title}</h1><p>{description}</p></div>{children}</div>;
}
export function ModuleAccess({ module, actor }: { module: Module; actor: Actor }) {
  const label = modules.find(([slug]) => slug === module)![1];
  const target = modules.find(([slug]) => can(actor, slug));
  const available = modules.filter(([slug]) => slug !== module && slug !== target?.[0] && can(actor, slug));
  return <section className={s.accessPage}>
    <header className={s.accessIntro}>
      <span className={s.accessIcon} aria-hidden="true"><LockKeyhole size={24}/></span>
      <div><span className={s.accessEyebrow}>Module access</span><h1>{label}</h1>
        <p>Your <strong>{actor.role}</strong> role doesn’t currently include access to this module.</p>
      </div>
    </header>
    <div className={s.accessFacts}>
      <article><span>Current role</span><strong>{actor.role}</strong><small>Module access follows permissions assigned to your role.</small></article>
      <article><span>To open this module</span><strong>Contact your Airlane administrator</strong><small>Ask them to grant access to {label}.</small></article>
    </div>
    {!!available.length && <section className={s.accessModules}>
      <div><h2>Available modules</h2><p>Continue with a module available to your role.</p></div>
      <nav aria-label="Available modules">{available.slice(0, 6).map(([slug, name]) => <Link key={slug} href={slug === "dashboard" ? "/admin" : "/admin/" + slug}>{name}<ArrowRight size={15}/></Link>)}</nav>
    </section>}
    {target && <Link className={s.accessDashboard} href={target[0] === "dashboard" ? "/admin" : "/admin/" + target[0]}>Go to {target[1]} <ArrowRight size={15}/></Link>}
  </section>;
}
export function Panel({ title, sub, action, children, hideHeader = false, className = "" }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; hideHeader?: boolean; className?: string }) {
  return <section className={[s.panel, className].filter(Boolean).join(" ")}>
    {!hideHeader && <header className={s.panelHeader}><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{action}</header>}
    {children}
  </section>;
}
const tones: Record<string, string> = { "In progress": "purple", Confirmed: "blue", Assigned: "purple", Completed: "green", Cancelled: "grey", Active:"green",Verified:"green",Approved:"green",Resolved:"green",Delivered:"green",Blocked:"red",Rejected:"red",Inactive:"grey",Maintenance:"amber",Proposed:"amber",Pending:"amber",Queued:"amber", Incomplete: "amber", Unassigned: "amber", Failed: "red", Skipped: "grey", Accepted: "green" };
export function Badge({ value }: { value: string }) {
  return <span className={s.badge} data-tone={tones[value] || "grey"}><i/>{value}</span>;
}
export function Empty({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className={s.empty}><Inbox size={23}/><strong>{title}</strong>{description && <p>{description}</p>}{children && <div>{children}</div>}</div>;
}
export function TripType({ trip }: { trip: Booking["tripType"] }) {
  const Icon = trip === "Airport Pickup" ? PlaneLanding : PlaneTakeoff;
  return <span className={s.trip}><Icon size={15} aria-hidden="true"/>{trip}</span>;
}
