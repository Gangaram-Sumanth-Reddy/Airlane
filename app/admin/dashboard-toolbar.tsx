"use client";

import Link from "next/link";
import { Bell, ChevronDown, LogOut, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { can, type Actor } from "@/lib/platform/modules";
import s from "./dashboard.module.css";

type Match = { group: string; label: string; detail: string; href: string };

export function DashboardToolbar({ actor, onSignOut, signingOut }: { actor: Actor; onSignOut: () => void; signingOut: boolean }) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<"search" | "account" | null>(null);
  const [response, setResponse] = useState<{ term: string; matches: Match[]; failed?: boolean } | null>(null);
  const [attention, setAttention] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const account = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const value = term.trim();
  const notifications = can(actor, "notifications");

  useEffect(() => {
    if (!notifications) return;
    const controller = new AbortController();
    fetch("/api/admin/dashboard/search", { signal: controller.signal }).then(async r => {
      if (r.ok) setAttention(Boolean((await r.json()).needsAttention));
    }).catch(() => {});
    return () => controller.abort();
  }, [notifications]);

  useEffect(() => {
    if (open !== "search" || value.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const r = await fetch("/api/admin/dashboard/search?q=" + encodeURIComponent(value), { signal: controller.signal });
        if (!r.ok) throw new Error();
        const { matches } = await r.json();
        if (!controller.signal.aborted) setResponse({ term: value, matches });
      } catch {
        if (!controller.signal.aborted) setResponse({ term: value, matches: [], failed: true });
      }
    }, 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [value, open]);

  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [open]);

  const matches = response?.term === value ? response.matches : [];
  const placeholder = can(actor, "drivers") ? "Search bookings, passengers, drivers…" : "Search bookings and passengers…";
  return <div className={s.toolbar} ref={root} onKeyDown={e => {
    if (e.key === "Escape") {
      if (open === "account") account.current?.focus();
      if (open === "search") search.current?.focus();
      setOpen(null);
    }
  }}>
    <div className={s.searchBox}>
      <Search size={18} aria-hidden="true"/>
      <input ref={search} type="search" aria-label={placeholder} placeholder={placeholder} maxLength={120}
        value={term} onChange={e => { setTerm(e.target.value); setOpen("search"); }} onFocus={() => setOpen("search")}
        onKeyDown={e => {
          if (e.key === "ArrowDown" || e.key === "Enter") {
            const first = root.current?.querySelector<HTMLAnchorElement>("[data-search-results] a");
            if (first) { e.preventDefault(); if (e.key === "Enter") first.click(); else first.focus(); }
          }
        }}/>
      {open === "search" && value.length >= 2 && <div className={s.searchResults} data-search-results aria-label="Search results" onKeyDown={e => {
        if (!["ArrowDown","ArrowUp"].includes(e.key)) return;
        const links = Array.from(e.currentTarget.querySelectorAll("a"));
        const index = links.indexOf(document.activeElement as HTMLAnchorElement);
        e.preventDefault();
        if (index === 0 && e.key === "ArrowUp") search.current?.focus();
        else links[Math.min(links.length - 1, index + (e.key === "ArrowDown" ? 1 : -1))]?.focus();
      }}>
        {matches.length ? matches.map((m, i) => <div key={m.href}>
          {matches[i-1]?.group !== m.group && <strong>{m.group}</strong>}
          <Link href={m.href} onClick={() => setOpen(null)}>{m.label}{m.detail && <small>{m.detail}</small>}</Link>
        </div>) : <p role="status">{response?.term !== value ? "Searching…" : response.failed ? "Search is unavailable. Try again." : "No matching records."}</p>}
      </div>}
    </div>
    {notifications && <Link className={s.bell} href="/admin/notifications" aria-label={attention ? "Notifications requiring attention" : "Open notifications"}>
      <Bell size={21}/>{attention && <i/>}</Link>}
    <div className={s.account}>
      <button ref={account} onClick={() => setOpen(open === "account" ? null : "account")} aria-label="Account menu" aria-expanded={open === "account"}>
        <span className={s.avatar}>{actor.name.trim().charAt(0).toUpperCase()}</span><b>{actor.name}</b><ChevronDown size={14}/>
      </button>
      {open === "account" && <div className={s.accountMenu}><strong>{actor.name}</strong><small>{actor.role}</small>
        <button onClick={onSignOut} disabled={signingOut}><LogOut size={15}/>Sign out</button></div>}
    </div>
  </div>;
}
