"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  Car,
  Users,
  Contact,
  Plane,
  Coins,
  Bell,
  Mail,
  LifeBuoy,
  ChartColumn,
  Shield,
  ScrollText,
  Settings,
  Route,
  LayoutDashboard,
  Star,
  FilePenLine,
  Cable,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  X,
} from "lucide-react";
import { DashboardToolbar } from "./dashboard-toolbar";
import { Brand, BrandMark } from "../brand-mark";
import s from "./operations.module.css";

import { modules, can, type Actor } from "@/lib/platform/modules";
const groups = Array.from(new Set(modules.map((entry) => entry[2]))).map(
  (name) => ({
    name,
    items: modules.filter((entry) => entry[2] === name),
  }),
);

function revealActive(nav: HTMLElement | null) {
  const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!nav || !active || !nav.clientHeight) return;
  const item = active.getBoundingClientRect(),
    bounds = nav.getBoundingClientRect();
  if (item.bottom > bounds.bottom)
    nav.scrollTop += item.bottom - bounds.bottom + 6;
  else if (item.top < bounds.top) nav.scrollTop -= bounds.top - item.top + 6;
}
const navIcons = {
  dashboard: LayoutDashboard,
  reviews: Star,
  content: FilePenLine,
  integrations: Cable,
  bookings: ClipboardList,
  dispatch: Route,
  drivers: Contact,
  vehicles: Car,
  passengers: Users,
  airports: Plane,
  pricing: Coins,
  notifications: Bell,
  templates: Mail,
  support: LifeBuoy,
  reports: ChartColumn,
  staff: Shield,
  audit: ScrollText,
  settings: Settings,
};
export function StaffSignIn() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      window.location.reload();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not sign in. Try again.",
      );
      setBusy(false);
    }
  }
  return (
    <main className={s.signin}>
      <div className={s.loginCard}>
        <header className={s.loginHeading}>
          <Brand />
          <h1>Staff sign in</h1>
          <p>Access your Airlane operations workspace.</p>
        </header>
        <form onSubmit={signIn}>
          <label>
            Staff email
            <span className={s.loginField}>
              <Mail size={17} aria-hidden="true" />
              <input
                name="email"
                type="email"
                autoComplete="username"
                placeholder="Optional for setup access"
              />
            </span>
          </label>
          <label>
            Staff password
            <span className={s.loginField}>
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </span>
          </label>
          {error && (
            <p className={s.errorText} role="alert">
              {error}
            </p>
          )}
          <button className={s.primary} disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}{" "}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>
        <Link href="/" className={s.textLink}>
          Passenger website <ArrowUpRight size={14} />
        </Link>
      </div>
    </main>
  );
}

export function Workspace({
  children,
  actor,
}: {
  children: ReactNode;
  actor: Actor;
}) {
  const path = usePathname(),
    isBookings = path.startsWith("/admin/bookings");
  const drawer = useRef<HTMLDialogElement>(null),
    desktopNav = useRef<HTMLElement>(null),
    menu = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [exitError, setExitError] = useState(false),
    [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    revealActive(desktopNav.current);
  }, [path, collapsed]);
  useEffect(() => {
    const layout = matchMedia(
      "(max-width: 850px), (max-height: 560px) and (min-width: 480px)",
    );
    const closeDrawerOnDesktop = () => {
      if (!layout.matches && drawer.current?.open) drawer.current.close();
    };
    layout.addEventListener("change", closeDrawerOnDesktop);
    return () => layout.removeEventListener("change", closeDrawerOnDesktop);
  }, []);
  async function signOut() {
    setSigningOut(true);
    setExitError(false);
    try {
      const r = await fetch("/api/admin/session", { method: "DELETE" });
      if (!r.ok) throw new Error();
      window.location.replace("/admin");
    } catch {
      setExitError(true);
      setSigningOut(false);
    }
  }
  function nav(mobile: boolean) {
    const compact = !mobile && collapsed;
    const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
    const close = () => {
      if (mobile) drawer.current?.close();
    };
    return (
      <>
        <div className={s.brandRow}>
          <Link aria-label="Airlane dashboard" href="/admin" onClick={close}>
            {compact ? (
              <BrandMark className={s.railMark} decorative />
            ) : (
              <Brand />
            )}
          </Link>
          {mobile ? (
            <button
              className={s.iconButton}
              onClick={close}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          ) : (
            <button
              type="button"
              className={s.iconButton}
              onClick={() => setCollapsed((previous) => !previous)}
              aria-label={toggleLabel}
              title={toggleLabel}
              aria-expanded={!collapsed}
              aria-controls="desktop-operations-nav"
            >
              {collapsed ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
          )}
        </div>
        <nav
          ref={mobile ? undefined : desktopNav}
          id={mobile ? undefined : "desktop-operations-nav"}
          className={s.nav}
          aria-label="Operations navigation"
        >
          {groups.map(({ name, items }) => {
            return (
              <section
                key={name}
                aria-label={name}
                className={s.navItem}
              >
                {items.map(([slug, label]) => {
                  const Icon = navIcons[slug];
                  const allowed = can(actor, slug);
                  const href =
                      slug === "dashboard" ? "/admin" : "/admin/" + slug,
                    active =
                      path === href || (slug === "bookings" && isBookings);
                  return (
                    <Link
                      key={slug}
                      href={
                        slug === "dashboard" && !allowed
                          ? "/admin?view=dashboard"
                          : href
                      }
                      className={active ? s.currentNav : ""}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      aria-label={compact ? label : undefined}
                      aria-description={
                        allowed ? undefined : "Additional staff access required"
                      }
                      title={
                        !allowed
                          ? label + " · Additional staff access required"
                          : compact
                            ? label
                            : undefined
                      }
                    >
                      <span className={s.navIcon} aria-hidden="true">
                        <Icon size={16} />
                        {!allowed && (
                          <LockKeyhole size={9} className={s.navLock} />
                        )}
                      </span>
                      {!compact && label}
                    </Link>
                  );
                })}
              </section>
            );
          })}
        </nav>
        <div className={s.sideBottom}>
          <div className={s.staff}>
            {!compact && (
              <>
                <CircleUserRound size={22} />
                <span>
                  {actor.name}
                  <small>{actor.role}</small>
                </span>
              </>
            )}
            <button
              className={s.iconButton}
              onClick={signOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
          {exitError && (
            <p role="alert" className={s.errorText}>
              Sign-out failed. Try again.
            </p>
          )}
        </div>
      </>
    );
  }
  return (
    <div className={s.shell} data-collapsed={collapsed}>
      <aside className={s.sidebar}>{nav(false)}</aside>
      <dialog
        ref={drawer}
        className={s.drawer}
        aria-label="Workspace navigation"
        onClose={() => menu.current?.focus()}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current?.close();
        }}
      >
        <div className={s.drawerInside}>{nav(true)}</div>
      </dialog>
      <div className={s.mainCol}>
        <header className={s.topbar}>
          <button
            ref={menu}
            className={s.menuButton}
            onClick={() => {
              drawer.current?.showModal();
              revealActive(drawer.current?.querySelector("nav") ?? null);
            }}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          {(path === "/admin" || modules.some(([slug]) => path === "/admin/" + slug)) && can(actor, "dashboard") ? <DashboardToolbar actor={actor} onSignOut={signOut} signingOut={signingOut}/> : <>
          <nav className={s.crumb} aria-label="Breadcrumb">
            <Link href="/admin" aria-label="Workspace">
              <BrandMark className={s.mobileMark} decorative />
              <span className={s.workspaceLabel}>Workspace</span>
            </Link>
            <ChevronRight size={13} />
            {path.startsWith("/admin/bookings/") ? (
              <>
                <Link href="/admin/bookings">Bookings</Link>
                <ChevronRight size={13} />
                <strong aria-current="page">Details</strong>
              </>
            ) : (
              <strong aria-current="page">
                {modules.find(([slug]) => path === "/admin/" + slug)?.[1] ||
                  "Dashboard"}
              </strong>
            )}
          </nav>
          <div className={s.region}>
            <MapPin size={14} /> Bengaluru <i /> IST
          </div>
          </>}
        </header>
        <main className={s.content}>{children}</main>
      </div>
    </div>
  );
}

export function RefreshButton() {
  return (
    <button
      type="button"
      className={s.quietButton}
      onClick={() => window.location.reload()}
    >
      <RefreshCw size={14} />
      Refresh
    </button>
  );
}
