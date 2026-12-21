"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, SlidersHorizontal, X } from "lucide-react";
import {
  actions,
  can,
  modules,
  roles,
  type Module,
  type Permission,
  type Role,
} from "@/lib/platform/modules";
import { filters } from "@/lib/platform/directory-views";
import { reportTypes } from "@/lib/platform/report-types";
import type { Row } from "@/lib/platform/db";
import s from "./directory.module.css";

export function SidePanel({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.drawer}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={s.sheet}>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close panel" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function DirectoryFilters({
  view,
  query,
  dates,
}: {
  view: string;
  query: string;
  dates?: { from?: string; to?: string };
}) {
  const router = useRouter(),
    p = new URLSearchParams(query),
    [open, setOpen] = useState(false);
  const defs = filters[view] || [];
  const count = defs.filter((f) => p.has(f.key)).length + Number(p.has("q"));
  return (
    <>
      <button
        className={s.icon}
        aria-label="Advanced filters"
        title="Advanced filters"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={18} />
        {count > 0 && <i>{count}</i>}
      </button>
      {open && (
        <SidePanel title="Advanced filters" close={() => setOpen(false)}>
          <form
            className={s.filterForm}
            onSubmit={(e) => {
              e.preventDefault();
              const next = new URLSearchParams();
              for (const key of ["view", "section"])
                if (p.get(key)) next.set(key, p.get(key)!);
              for (const [k, v] of new FormData(e.currentTarget))
                if (String(v).trim()) next.set(k, String(v).trim());
              router.push(location.pathname + "?" + next);
              setOpen(false);
            }}
          >
            {view === "reports" ? (
              <label>
                Report
                <select name="kind" defaultValue={p.get("kind") || "bookings"}>
                  {Object.entries(reportTypes).map(([key, d]) => (
                    <option key={key} value={key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Search records
                <input name="q" type="search" defaultValue={p.get("q") || ""} />
              </label>
            )}
            {defs.map((f) => (
              <label key={f.key}>
                {f.label}
                {f.options ? (
                  <select name={f.key} defaultValue={p.get(f.key) || ""}>
                    <option value="">All</option>
                    {f.options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={f.key}
                    type={f.type || "text"}
                    min={f.type === "number" ? 0 : undefined}
                    defaultValue={
                      p.get(f.key) || dates?.[f.key as "from" | "to"] || ""
                    }
                  />
                )}
              </label>
            ))}
            {view === "passengers" && (
              <label>
                Sort by
                <select name="sort" defaultValue={p.get("sort") || ""}>
                  <option value="">Passenger name</option>
                  <option>Newest registered</option>
                  <option>Oldest registered</option>
                  <option>Most bookings</option>
                  <option>Recent activity</option>
                </select>
              </label>
            )}
            <footer>
              <button type="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className={s.primary}>Apply filters</button>
            </footer>
          </form>
        </SidePanel>
      )}
    </>
  );
}

export function RecordPreview({
  label,
  fields,
  href,
  close,
}: {
  label: string;
  fields: [string, string][];
  href?: string;
  close: () => void;
}) {
  return (
    <SidePanel title={label} close={close}>
      <dl className={s.facts}>
        {fields.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {href && (
        <footer>
          <Link className={s.primary} href={href} onClick={close}>
            Open full details <ArrowRight size={15} />
          </Link>
        </footer>
      )}
    </SidePanel>
  );
}

export function PermissionMatrix({
  rows,
  onSave,
  busy,
}: {
  rows: Row[];
  onSave: (body: unknown) => void;
  busy: boolean;
}) {
  const [role, setRole] = useState<Role>("Operations"),
    [slug, setSlug] = useState<Module>("dashboard");
  const stored = rows.find((r) => r.role === role && r.module === slug);
  const defaultValues: Permission[] = stored
    ? JSON.parse(String(stored.permissions))
    : actions.filter((a) => can(role, slug, a));
  const [draft, setDraft] = useState<Permission[] | null>(null);
  const current = draft ?? defaultValues;
  return (
    <form
      className={s.matrix}
      onSubmit={(e) => {
        e.preventDefault();
        if (
          confirm("Apply these access changes to all staff with this role?")
        ) {
          onSave({
            action: "permissions",
            values: {
              role,
              module: slug,
              permissions: current,
              previous: stored?.permissions ?? null,
            },
          });
          setDraft(null);
        }
      }}
    >
      <label>
        Role
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role);
            setDraft(null);
          }}
        >
          {roles
            .filter((r) => r !== "Super Admin")
            .map((r) => (
              <option key={r}>{r}</option>
            ))}
        </select>
      </label>
      <label>
        Module
        <select
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value as Module);
            setDraft(null);
          }}
        >
          {modules
            .filter(([id]) => id !== "staff")
            .map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </select>
      </label>
      <fieldset>
        <legend>Allowed actions</legend>
        {actions.map((a) => (
          <label key={a}>
            <input
              type="checkbox"
              checked={current.includes(a)}
              onChange={(e) =>
                setDraft(
                  e.target.checked
                    ? Array.from(new Set<Permission>(["view", ...current, a]))
                    : a === "view"
                      ? []
                      : current.filter((x) => x !== a),
                )
              }
            />
            {a}
          </label>
        ))}
      </fieldset>
      <button disabled={busy || !draft} className={s.primary}>
        Save permissions
      </button>
    </form>
  );
}
