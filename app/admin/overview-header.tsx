"use client";
import { useId, useState, type ReactNode } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import s from "./(portal)/bookings/bookings.module.css";

export function OverviewHeader({ title, description, metrics, children }: {
  title: string; description: string; metrics: ReactNode; children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <>
    <header className={s.heading}><div><h1>{title}</h1><p>{description}</p></div>
      <div className={s.headerActions}>
        <button className={s.overviewButton} aria-expanded={expanded} aria-controls={id}
          onClick={() => setExpanded(!expanded)}><ChartNoAxesColumn size={16}/>Quick overview</button>
        {children}
      </div>
    </header>
    <div id={id} className={s.overview} hidden={!expanded}>{expanded && metrics}</div>
  </>;
}
