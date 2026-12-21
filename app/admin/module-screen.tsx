"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChartNoAxesColumn, Download, Plus, RefreshCw } from "lucide-react";
import { ManagedCopy } from "../managed-copy";
import { contentOptions } from "@/lib/platform/content-options";
import { ContentItems } from "./content-items";
import {
  DirectoryFilters,
  PermissionMatrix,
  RecordPreview,
  SidePanel,
} from "./directory-tools";
import {
  filters,
  listTitles,
  pageTitles,
} from "@/lib/platform/directory-views";
import layout from "./directory.module.css";
import type { Actor, Permission } from "@/lib/platform/modules";
import { useRouter } from "next/navigation";
import { Panel, Empty, Badge } from "./operations-ui";
import { ResourceDocuments } from "./resource-documents";
import { FareView } from "./fare-view";
import { sections, contentLabels } from "@/lib/platform/module-sections";
import type { FareRules, ServiceRoute } from "@/lib/platform/fare";
import { reportTypes, type ReportKind } from "@/lib/platform/report-types";
import { TransferWorkspace } from "./(portal)/dispatch/transfer-workspace";
import { fields, settingLabels } from "@/lib/platform/fields";
import {
  can,
  modules,
  roles,
  type Role,
  type Module,
} from "@/lib/platform/modules";
import type { Row } from "@/lib/platform/db";
import { maxTestimonialPhotoBytes } from "@/lib/testimonial-photo";
import type { dispatchDetails } from "@/lib/platform/dispatch";
import s from "./operations.module.css";
export type ScreenData = {
  metrics?: { label: string; value: number }[];
  trend?: Row[];
  checkedAt?: string;
  generatedAt?: string;
  deliveryConfigured?: boolean;
  liveRates?: Record<string, number>;
  fareRules?: Record<string, FareRules>;
  serviceRoutes?: ServiceRoute[];
  timeZone?: string;
  maintenance?: Row[];
  performance?: Row;
  attachments?: Row[];
  related?: Row[];
  kind?: ReportKind;
  rows?: Row[];
  record?: Row;
  choices?: Row[];
  locations?: Row[];
  areas?: Row[];
  history?: Row[];
  defaults?: Row[];
  total?: number;
  profilePermissions?: Actor["permissions"];
  page?: number;
  pageSize?: number;
  activity?: Row[];
  passengerStats?: Row;
  passengerVehicles?: Row[];
  from?: string;
  to?: string;
  dispatch?: Awaited<ReturnType<typeof dispatchDetails>>;
};
const display: Record<string, string[]> = {
  drivers: [
    "id",
    "name",
    "phone",
    "licence",
    "licence_expiry",
    "usual_vehicle",
    "availability",
    "document_status",
    "completed_trips",
    "status",
  ],
  vehicles: [
    "registration",
    "model",
    "category",
    "assigned_driver",
    "availability",
    "status",
  ],
  passengers: [
    "id",
    "name",
    "phone",
    "email",
    "booking_count",
    "completed_trips",
    "last_trip",
    "created_at",
    "status",
  ],
  reviews: ["profile_photo", "first_name", "rating", "story", "moderation", "allow_publication", "featured", "display_order"],
  routes: ["city", "location", "distance_km", "travel_minutes", "status"],
  content: ["id", "title", "published"],
  integrations: ["service", "status", "detail"],
  locations: ["name", "kind", "city", "address", "status"],
  areas: ["name", "city", "description", "status"],
  airports: ["name", "area", "status"],
  staff: ["name", "email", "role", "department", "last_activity", "status"],
  support: ["topic", "name", "priority", "status", "created_at"],
  pricing: ["category", "fare", "status", "created_at"],
  templates: ["event", "subject", "version", "active"],
  notifications: [
    "channel",
    "kind",
    "booking_id",
    "recipient",
    "status",
    "attempts",
  ],
  audit: ["created_at", "module", "actor", "action", "target", "severity"],
  settings: ["id", "value"],
  reports: ["date", "vehicle", "status", "rides", "quoted_inr"],
};
const labels: Record<string, string> = {
  booking_count: "Bookings",
  last_trip: "Last travel date",
  id: "Reference",
  created_at: "Recorded",
  licence_expiry: "Licence expiry",
  quoted_inr: "Quoted INR",
  booking_id: "Booking",
  active: "Published",
  allow_publication: "Publication consent",
  featured: "Featured on homepage",
  display_order: "Display order",
  profile_photo: "Profile photo",
  assigned_by: "Assigned by",
  actor: "Staff / account",
  seo_title: "Search title",
  seo_description: "Search description",
};
const title = (s: string) =>
  labels[s] || s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
const isEnabled = (value: unknown) =>
  value === true || value === 1 || value === "1" || value === "true";
function val(r: Row, k: string): string {
  if (k === "locations" && r[k])
    return (
      (JSON.parse(String(r[k])) as { label: string; address: string }[])
        .map((place) => place.label + " · " + place.address)
        .join(" / ") || "—"
    );
  if (k === "preferences" && r[k])
    return (
      Object.entries(JSON.parse(String(r[k])))
        .map(([key, value]) => title(key) + " · " + value)
        .join(", ") || "—"
    );
  return r[k] == null || r[k] === ""
    ? "—"
    : k === "active" || k === "published" || k === "allow_publication" || k === "featured"
      ? isEnabled(r[k]) ? "Yes" : "No"
      : String(r[k]);
}
function Table({
  rows,
  cols,
  href,
  timeZone,
  previewLabel,
  passengerVehicles,
  passengerPreview = false,
  emptyTitle = "No records found",
  emptyDescription,
  rowActions,
}: {
  previewLabel?: string;
  passengerVehicles?: Row[];
  passengerPreview?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  rows: Row[];
  cols: string[];
  href?: (r: Row) => string;
  timeZone?: string;
  rowActions?: (r: Row) => ReactNode;
}) {
  const [selected, setSelected] = useState<Row | null>(null);
  if (!rows.length) return <Empty title={emptyTitle} description={emptyDescription} />;
  return (
    <div
      className={s.tableScroll}
      role="region"
      aria-label="Records table"
      tabIndex={0}
    >
      <table className={s.table}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{title(c)}</th>
            ))}
            {(previewLabel || href || rowActions) && <th>{rowActions ? "Actions" : "Details"}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={String(r.id ?? i)}
              className={previewLabel ? layout.row : undefined}
              tabIndex={previewLabel ? 0 : undefined}
              aria-label={previewLabel ? `Open ${String(r.name || title(String(r.id || "record")))}` : undefined}
              onClick={previewLabel ? () => setSelected(r) : undefined}
              onKeyDown={previewLabel ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelected(r);
                }
              } : undefined}
            >
              {cols.map((k) => (
                <td key={k}>
                  {k === "profile_photo" ? (
                    r.has_photo ? (
                      <img
                        className={s.reviewTablePhoto}
                        src={`/api/testimonials/${encodeURIComponent(String(r.id))}/photo?scope=staff`}
                        alt={`${String(r.first_name || "Passenger")} profile photo`}
                        loading="lazy"
                      />
                    ) : "—"
                  ) : (k === "id" && settingLabels[String(r.id)]) ||
                    (timeZone && k === "created_at" && r[k] ? (
                      new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone,
                      }).format(new Date(String(r[k])))
                    ) : ["status", "moderation", "verification"].includes(k) ? (
                      <Badge value={val(r, k)} />
                    ) : (
                      val(r, k)
                    ))}
                </td>
              ))}
              {rowActions ? (
                <td onClick={(e) => e.stopPropagation()}>
                  <div className={s.rowActions}>{rowActions(r)}</div>
                </td>
              ) : previewLabel ? (
                <td>
                  <button
                    type="button"
                    className={s.quietButton}
                    aria-label="Inspect details"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(r);
                    }}
                  >
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </td>
              ) : (
                href && (
                  <td>
                    <Link className={s.ref} href={href(r)}>
                      Open
                    </Link>
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {selected && passengerPreview ? (
        <SidePanel title={String(selected.name || "Passenger profile")} close={() => setSelected(null)}>
          <div className={s.passengerPreview}>
            <div className={s.passengerSummary}>
              <Badge value={String(selected.status || "Unknown")} />
              <p>{String(selected.email || "No email on file")}</p>
              <p>{String(selected.phone || "No phone on file")}</p>
            </div>
            <section className={s.passengerPreviewSection}>
              <h3>Vehicles used</h3>
              {(passengerVehicles || []).filter((vehicle) => String(vehicle.passenger_id) === String(selected.id)).length ? (
                <ul className={s.passengerVehicleList}>
                  {(passengerVehicles || []).filter((vehicle) => String(vehicle.passenger_id) === String(selected.id)).map((vehicle, index) => (
                    <li key={String(vehicle.vehicle_id || vehicle.vehicle_number) + index}>
                      <strong>{String(vehicle.vehicle_number || "Vehicle not assigned")}</strong>
                      <span>{String(vehicle.vehicle_model || "Vehicle")}</span>
                      <small>{String(vehicle.trips || 0)} {Number(vehicle.trips) === 1 ? "trip" : "trips"}{vehicle.last_used ? ` · Last used ${String(vehicle.last_used)}` : ""}</small>
                    </li>
                  ))}
                </ul>
              ) : <p className={s.passengerNoVehicles}>No vehicle assignments recorded for this passenger yet.</p>}
            </section>
            <dl className={s.passengerFacts}>
              <div><dt>Total bookings</dt><dd>{String(selected.booking_count ?? 0)}</dd></div>
              <div><dt>Completed trips</dt><dd>{String(selected.completed_trips ?? 0)}</dd></div>
              <div><dt>Last travel date</dt><dd>{String(selected.last_trip || "—")}</dd></div>
              <div><dt>Registered</dt><dd>{String(selected.created_at || "—")}</dd></div>
            </dl>
            {href && <footer><Link className={s.quietButton} href={href(selected)} onClick={() => setSelected(null)}>Open full profile <ArrowRight size={15} /></Link></footer>}
          </div>
        </SidePanel>
      ) : selected && (
        <RecordPreview
          label={previewLabel || "Record details"}
          fields={Object.keys(selected)
            .filter(
              (k) =>
                ![
                  "revision",
                  "rules",
                  "presentation",
                  "has_photo",
                  "preferences",
                  "locations",
                ].includes(k),
            )
            .map((k) => [title(k), val(selected, k)])}
          href={href?.(selected)}
          close={() => setSelected(null)}
        />
      )}
    </div>
  );
}
export function ModuleScreen({
  mod,
  data,
  query,
  mayReadBookings,
  mayChangeDispatch = true,
  actor,
}: {
  mod: Module;
  data: ScreenData;
  query: string;
  mayReadBookings: boolean;
  mayChangeDispatch?: boolean;
  actor?: Actor;
}) {
  const router = useRouter(),
    q = new URLSearchParams(query),
    record =
      data.record ||
      (mod === "settings"
        ? data.rows?.find((r) => r.id === q.get("id"))
        : undefined);
  const [inviteMode, setInviteMode] = useState(false),
    [inviteUrl, setInviteUrl] = useState("");
  const [editingReview, setEditingReview] = useState<Row | null>(null);
  const [editing, setEditing] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [preview, setPreview] = useState(""),
    [values, setValues] = useState<Record<string, string>>({});
  const d = data.dispatch;
  const hasAssignment = !!(
    d &&
    (d.booking.status === "Assigned" ||
      d.booking.driver_name ||
      d.booking.driver_phone ||
      d.booking.vehicle_registration ||
      d.assignments.some((item) => !item.released_at))
  );
  const section = q.get("section") || "";
  const views = sections[mod];
  const selectedView =
    mod === "content" && !section ? q.get("id") || "" : section;
  const staffLog = mod === "staff" && section === "activity" && !record;
  const roleMatrix = mod === "staff" && section === "access" && !record;
  const fieldSet =
    mod === "airports" &&
    ["routes", "areas", "locations"].includes(q.get("view") || "")
      ? q.get("view")!
      : mod;
  const reportKind = data.kind || "bookings";
  const allowed = (permission: Permission) =>
    !actor || can(actor, mod, permission);
  const [servicePreview, setServicePreview] = useState<Row | null>(null);
  const [overview, setOverview] = useState(false),
    [mobilePreview, setMobilePreview] = useState(false);
  const exportUrl = (format: string) =>
    "/api/operations/reports/export?" +
    new URLSearchParams({
      ...Object.fromEntries(q),
      kind: reportKind,
      from: data.from || "",
      to: data.to || "",
      format,
    });
  const [action, setAction] = useState(
      d?.booking.trip_started_at
        ? "complete"
        : q.get("view") === "release" && hasAssignment
          ? "release"
          : "assign",
    ),
    [driver, setDriver] = useState(""),
    [vehicle, setVehicle] = useState(""),
    [reason, setReason] = useState(""),
    [review, setReview] = useState(false);
  const [travelDate, setTravelDate] = useState(String(d?.booking.date || "")),
    [travelTime, setTravelTime] = useState(
      String(d?.booking.time || "").slice(0, 5),
    ),
    [location, setLocation] = useState(
      String(
        (d?.booking.trip_type === "Airport Pickup"
          ? d?.booking.drop_location
          : d?.booking.pickup) || "",
      ),
    );
  const url = (changes: Record<string, string>) => {
    const p = new URLSearchParams(query);
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return "/admin/" + mod + "?" + p;
  };
  async function submit(payload: unknown) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/operations/" + mod, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
        v = await r.json();
      if (!r.ok) throw Error(v.error);
      if (v.subject) {
        setPreview(v.html);
        return;
      }
      if (v.invitation)
        setInviteUrl(new URL(v.invitation, window.location.origin).href);
      setMessage(
        v.detail
          ? String(v.detail)
          : v.invitation
            ? "Invitation created. Share this single-use link with the staff member within 48 hours."
            : "Saved successfully.",
      );
      if (d && action === "start") setAction("complete");
      if (d && action === "release") setAction("assign");
      setEditing(false);
      setEditingReview(null);
      setReview(false);
      router.refresh();
    } catch (e) {
      setReview(false);
      setMessage(e instanceof Error ? e.message : "Please try again.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  const feedback = message && (
    <p className={s.formMessage} role="status">
      {message}
    </p>
  );
  if (d) {
    const b = d.booking,
      closed = ["Completed", "Cancelled"].includes(String(b.status)),
      selectedDriver = d.drivers.find((v) => v.id === driver),
      selectedVehicle = d.vehicles.find((v) => v.id === vehicle);
    return (
      <TransferWorkspace data={d}>
        <div className={s.workForm}>
          {closed && <p>This transfer is {String(b.status).toLowerCase()}.</p>}
          {!closed && !mayChangeDispatch && (
            <p>Sign in with a named staff account to change this assignment.</p>
          )}
          {!closed && mayChangeDispatch && (
            <form
              className={s.workForm}
              onSubmit={(e) => {
                e.preventDefault();
                if (!review) {
                  setReview(true);
                  return;
                }
                void submit({
                  booking: b.id,
                  revision: b.revision,
                  action,
                  driver,
                  vehicle,
                  reason,
                  ...(action === "update"
                    ? { date: travelDate, time: travelTime, location }
                    : {}),
                });
              }}
            >
              <label>
                Booking action
                <select
                  value={action}
                  disabled={review}
                  onChange={(e) => setAction(e.target.value)}
                >
                  {!b.trip_started_at && (
                    <>
                      <option value="assign">
                        {hasAssignment
                          ? "Reassign driver or vehicle"
                          : "Assign driver and vehicle"}
                      </option>
                      {hasAssignment ? (
                        <option value="release">Release assignment</option>
                      ) : null}
                      <option value="update">Change trip details</option>
                      {b.status === "Assigned" && (
                        <option value="start">Start trip</option>
                      )}
                    </>
                  )}
                  <option value="cancel">Cancel booking</option>
                  {hasAssignment ? (
                    <option value="complete">Complete ride</option>
                  ) : null}
                </select>
              </label>
              {action === "assign" && (
                <div className={s.formGrid}>
                  <label>
                    Driver
                    <select
                      required
                      value={driver}
                      disabled={review}
                      onChange={(e) => {
                        setDriver(e.target.value);
                        const preferred = d.drivers.find(
                          (v) => v.id === e.target.value,
                        )?.vehicle_id;
                        if (
                          d.vehicles.some(
                            (v) =>
                              v.id === preferred &&
                              v.availability === "Available",
                          )
                        )
                          setVehicle(String(preferred));
                      }}
                    >
                      <option value="">Choose a driver</option>
                      {d.drivers.map((v) => (
                        <option
                          value={String(v.id)}
                          key={String(v.id)}
                          disabled={v.availability !== "Available"}
                        >
                          {v.name} · {v.availability}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Vehicle
                    <select
                      required
                      value={vehicle}
                      disabled={review}
                      onChange={(e) => setVehicle(e.target.value)}
                    >
                      <option value="">Choose a vehicle</option>
                      {d.vehicles.map((v) => (
                        <option
                          key={String(v.id)}
                          value={String(v.id)}
                          disabled={v.availability !== "Available"}
                        >
                          {v.registration} · {v.model} · {v.availability}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {action === "update" && (
                <div className={s.formGrid}>
                  <label>
                    Service date
                    <input
                      required
                      type="date"
                      value={travelDate}
                      disabled={review}
                      onChange={(e) => setTravelDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Pickup time (IST)
                    <input
                      required
                      type="time"
                      value={travelTime}
                      disabled={review}
                      onChange={(e) => setTravelTime(e.target.value)}
                    />
                  </label>
                  <label>
                    City address
                    <input
                      required
                      value={location}
                      disabled={review}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </label>
                </div>
              )}
              <label>
                <span id="dispatch-reason-label">Reason</span>
                <textarea
                  aria-labelledby="dispatch-reason-label"
                  value={reason}
                  disabled={review}
                  maxLength={500}
                  required={
                    action === "update" ||
                    action === "cancel" ||
                    action === "release" ||
                    (action === "assign" && hasAssignment)
                  }
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              {review && (
                <p>
                  Confirm {action} for {b.name} on{" "}
                  {action === "update" ? travelDate : b.date} at{" "}
                  {action === "update"
                    ? travelTime
                    : String(b.time).slice(0, 5)}{" "}
                  IST
                  {action === "update" && " · " + location}
                  {action === "assign"
                    ? " with " +
                      selectedDriver?.name +
                      " in " +
                      selectedVehicle?.registration
                    : ""}
                  ?
                </p>
              )}
              <div className={s.formActions}>
                <button className={s.primary} disabled={busy}>
                  {review ? "Confirm " + action : "Review change"}
                </button>
                {review && (
                  <button type="button" onClick={() => setReview(false)}>
                    Edit selection
                  </button>
                )}
              </div>
            </form>
          )}
          {feedback}
        </div>
      </TransferWorkspace>
    );
  }
  function edit(seed?: Row, invite = false) {
    setInviteMode(invite);
    setEditingReview(mod === "reviews" && seed ? seed : null);
    setInviteUrl("");
    if (mod === "content" && seed?.presentation) {
      const options = JSON.parse(String(seed.presentation));
      seed = {
        ...seed,
        ...options,
        items: JSON.stringify(options.items || []),
      };
    }
    setValues(
      Object.fromEntries(
        Object.entries(
          seed || (mod === "staff" ? { role: "Booking" } : {}),
        ).map(([k, v]) => [
          k,
          k === "allow_publication" ? (isEnabled(v) ? "yes" : "no") : String(v ?? ""),
        ]),
      ),
    );
    setPreview("");
    setEditing(true);
    setMessage("");
  }
  function handleForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      record &&
      ["Inactive", "Maintenance"].includes(values.status) &&
      values.status !== record.status &&
      !confirm("Change this record to " + values.status + "?")
    )
      return;
    if (mod === "settings" && !window.confirm("Apply this setting to Airlane?"))
      return;
    const fd = new FormData(e.currentTarget),
      button = (e.nativeEvent as SubmitEvent)
        .submitter as HTMLButtonElement | null;
    void submit({
      action:
        mod === "support" && !record
          ? "createCase"
          : mod === "reviews" && !record && !editingReview
            ? "create"
          : inviteMode
            ? "invite"
            : fieldSet === "areas"
              ? "saveArea"
              : fieldSet === "locations"
                ? "saveLocation"
                : fieldSet === "routes"
                  ? "saveRoute"
                  : button?.value || "save",
      id: editingReview?.id ?? record?.id,
      revision: editingReview?.revision ?? record?.revision,
      values: Object.fromEntries(fd),
    });
  }
  const createLabel = (
    {
      support: "Create enquiry",
      passengers: "Add passenger",
      drivers: "Add driver",
      vehicles: "Add vehicle",
      airports: "Add terminal",
      routes: "Add route",
      locations: "Add location",
      areas: "Add service area",
      staff: "Add staff member",
      pricing: "Propose fare",
      templates: "Create template",
      reviews: "Add testimonial",
    } as Record<string, string>
  )[fieldSet];
  const moduleInfo = modules.find(([id]) => id === mod)!;
  const driverPhoto = mod === "drivers" && record
    ? data.related?.find((doc) => String(doc.document_type).toLowerCase() === "profile photo" &&
      String(doc.mime).startsWith("image/") && !doc.replaced_by && doc.verification !== "Rejected")
    : undefined;
  const pagePreview = mod === "content" && editing
    ? contentOptions.safeParse({ ...values, items: JSON.parse(values.items || "[]") })
    : null;
  return (
    <div className={layout.page} data-directory data-list={!editing && !record && !roleMatrix}>
      <header className={layout.heading}>
        <div>
          <h1>{pageTitles[mod] || moduleInfo[1]}</h1>
          <p>{moduleInfo[3]}</p>
        </div>
        {!editing && !record && (
          <div className={layout.commands}>
            {!!data.metrics?.length && (
              <button
                aria-expanded={overview}
                onClick={() => setOverview(!overview)}
              >
                <ChartNoAxesColumn size={16} />
                Quick overview
              </button>
            )}
            {mod === "integrations" && (
              <button
                onClick={() => {
                  router.refresh();
                  setMessage("Status refreshed.");
                }}
              >
                <RefreshCw size={15} />
                Refresh status
              </button>
            )}
            {mod === "reports" && allowed("export") && (
              <>
                <a href={exportUrl("csv")}>
                  <Download size={15} />
                  Download CSV
                </a>
                <a href={exportUrl("xlsx")}>Download Excel</a>
              </>
            )}
            {mod === "audit" && allowed("export") && (
              <a href={"/api/operations/audit/export?" + q}>
                <Download size={15} />
                Export
              </a>
            )}
            {mod === "staff" &&
              !staffLog &&
              !roleMatrix &&
              allowed("create") && (
                <button onClick={() => edit(undefined, true)}>
                  Invite staff member
                </button>
              )}
            {createLabel && !staffLog && !roleMatrix && allowed("create") && (
              <button
                className={layout.primary}
                onClick={() =>
                  edit(mod === "templates" ? data.defaults?.[0] : undefined)
                }
              >
                <Plus size={15} />
                {createLabel}
              </button>
            )}
            {!roleMatrix && filters[staffLog ? "audit" : fieldSet] && (
              <DirectoryFilters
                view={staffLog ? "audit" : fieldSet}
                query={query}
                dates={mod === "reports" ? data : undefined}
              />
            )}
          </div>
        )}
      </header>
      {!record && !editing && overview && (
        <div className={layout.metrics}>
          {data.metrics?.map((m) => (
            <article key={m.label}>
              <span>{m.label}</span>
              <strong>{m.value.toLocaleString("en-IN")}</strong>
            </article>
          ))}
        </div>
      )}
      {overview && mod === "reports" && !!data.trend?.length && (
        <Panel
          title="Booking activity"
          sub="Most recent service dates in the selected report"
        >
          <div className={layout.trend}>
            {data.trend.map((row) => (
              <div key={String(row.date)}>
                <span>{String(row.date).slice(5)}</span>
                <meter
                  min={0}
                  max={Math.max(...data.trend!.map((v) => Number(v.rides)))}
                  value={Number(row.rides)}
                  aria-label={String(row.date) + " bookings"}
                />
                <strong>{row.rides}</strong>
              </div>
            ))}
          </div>
        </Panel>
      )}
      {servicePreview && (
        <RecordPreview
          label={String(servicePreview.service)}
          fields={Object.keys(servicePreview)
            .filter((k) => !["id", "group"].includes(k))
            .map((k) => [title(k), val(servicePreview, k)])}
          href={url({ id: String(servicePreview.id) })}
          close={() => setServicePreview(null)}
        />
      )}
      {!editing && views && (
        <nav
          className={layout.viewSelect}
          aria-label={modules.find((m) => m[0] === mod)![1] + " views"}
        >
          <label>
            View
            <select
              value={selectedView}
              onChange={(e) => {
                const next = e.target.value;
                const key =
                  mod === "content" && Object.hasOwn(contentLabels, next)
                    ? "id"
                    : "section";
                router.push(
                  "/admin/" +
                    mod +
                    (next ? "?" + new URLSearchParams({ [key]: next }) : ""),
                );
              }}
            >
              {Object.entries(views).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </nav>
      )}
      {!editing && mod === "airports" && (
        <nav className={s.formActions} aria-label="Location directory">
          <Link
            aria-current={fieldSet === "airports" ? "page" : undefined}
            href="/admin/airports"
          >
            Airport terminals
          </Link>
          <Link
            href="/admin/airports?view=routes"
            aria-current={fieldSet === "routes" ? "page" : undefined}
          >
            City routes
          </Link>
          <Link
            href="/admin/airports?view=locations"
            aria-current={fieldSet === "locations" ? "page" : undefined}
          >
            Locations
          </Link>
          <Link
            href="/admin/airports?view=areas"
            aria-current={fieldSet === "areas" ? "page" : undefined}
          >
            Service areas
          </Link>
        </nav>
      )}
      {mod === "settings" &&
        !record &&
        ["", "email", "whatsapp"].includes(section) && (
          <Link
            className={s.ref}
            href={
              "/admin/integrations" + (section ? "?section=" + section : "")
            }
          >
            {section
              ? "View integration status"
              : "Email and messaging configuration"}
          </Link>
        )}
      {feedback}
      {inviteUrl && (
        <label className={s.workForm}>
          Staff invitation link
          <input
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      {editing && (
        <Panel
          title={
            inviteMode
              ? "Invite staff member"
              : createLabel && !record && !editingReview
                ? createLabel
                : "Edit details"
          }
        >
          <form className={s.workForm} onSubmit={handleForm}>
            <div className={s.formGrid}>
              {fields[mod === "support" && !record ? "newCase" : fieldSet]
                ?.filter(
                  (f) =>
                    !(
                      mod === "content" &&
                      ((["starts", "ends"].includes(f.key) &&
                        record?.id !== "banner") ||
                        ([
                          "image_url",
                          "image_alt",
                          "cta_label",
                          "cta_url",
                        ].includes(f.key) &&
                          !["about", "home", "services", "banner"].includes(
                            String(record?.id),
                          )))
                    ) &&
                    !(inviteMode && ["password", "status"].includes(f.key)) &&
                    !(
                      mod === "content" &&
                      ["services", "banner"].includes(String(record?.id)) &&
                      f.key.startsWith("seo_")
                    ),
                )
                .map((f) => {
                  const v = values[f.key] ?? f.options?.[0] ?? "",
                    set = (v: string) => {
                      if (f.key === "location_id") {
                        const place = data.locations?.find((r) => r.id === v);
                        setValues((old) => ({
                          ...old,
                          location_id: v,
                          ...(place
                            ? {
                                location: String(place.label),
                                city: String(place.city),
                              }
                            : {}),
                        }));
                      } else if (mod === "templates" && f.key === "event") {
                        const def = data.defaults?.find((d) => d.event === v);
                        setValues((s) => ({
                          ...s,
                          event: v,
                          subject: String(def?.subject || ""),
                          body: String(def?.body || ""),
                        }));
                      } else setValues((s) => ({ ...s, [f.key]: v }));
                    };
                  return (
                    <label
                      key={f.key}
                      className={f.type === "textarea" ? s.wideField : ""}
                    >
                      {f.label}
                      {f.options ||
                      f.type === "vehicles" ||
                      f.type === "locations" ||
                      f.type === "areas" ||
                      f.type === "airports" ||
                      f.type === "staff" ? (
                        <select
                          name={f.key}
                          required={!f.optional}
                          value={v}
                          onChange={(e) => set(e.target.value)}
                        >
                          {f.options ? (
                            f.options.map((o) => <option key={o}>{o}</option>)
                          ) : (
                            <>
                              <option value="">
                                {f.optional
                                  ? "Unassigned"
                                  : "Choose a terminal"}
                              </option>
                              {(f.type === "locations"
                                ? data.locations
                                : f.type === "areas"
                                  ? data.areas
                                  : data.choices
                              )?.map((r) => (
                                <option key={String(r.id)} value={String(r.id)}>
                                  {r.label}
                                </option>
                              ))}
                            </>
                          )}
                        </select>
                      ) : f.type === "textarea" ? (
                        <textarea
                          name={f.key}
                          value={v}
                          rows={5}
                          required={!f.optional}
                          onChange={(e) => set(e.target.value)}
                        />
                      ) : (
                        <input
                          name={f.key}
                          type={
                            mod === "settings" &&
                            record?.id === "email_reply_to"
                              ? "email"
                              : f.type || "text"
                          }
                          value={v}
                          required={
                            !f.optional &&
                            !(
                              mod === "settings" &&
                              record?.id === "email_reply_to"
                            )
                          }
                          autoComplete={
                            f.type === "password" ? "new-password" : "off"
                          }
                          onChange={(e) => set(e.target.value)}
                        />
                      )}
                    </label>
                  );
                })}
            </div>
            {fieldSet === "pricing" && !!data.choices?.length && (
              <fieldset className={s.formGrid}>
                <legend>Route base fare overrides (INR)</legend>
                {data.choices.map((route) => (
                  <label key={String(route.id)}>
                    {route.label}
                    <input
                      name={"route:" + route.id}
                      type="number"
                      min="0"
                      max="1000000"
                      placeholder="Use vehicle base fare"
                    />
                  </label>
                ))}
              </fieldset>
            )}
            {mod === "content" && record?.id === "faqs" && (
              <p>
                Use one question line followed by its answer. Leave a blank line
                between questions.
              </p>
            )}
            {mod === "content" &&
              ["home", "services", "about", "faqs"].includes(
                String(record?.id),
              ) && (
                <ContentItems
                  initial={JSON.parse(values.items || "[]")}
                  faq={record?.id === "faqs"}
                  onChange={(items) => setValues((old) => ({ ...old, items: JSON.stringify(items) }))}
                />
              )}
            {mod === "content" && (
              <details>
                <summary>Preview page content</summary>
                <article className={s.panel}>
                  {pagePreview?.success ? <ManagedCopy copy={{
                    title: values.title,
                    body: record?.id === "faqs" && pagePreview.data.items.length ? "" : values.body,
                    options: {...pagePreview.data, items: pagePreview.data.items.filter((item) => item.visible)}
                  }}/> : <p>{pagePreview?.error.issues[0]?.message}</p>}
                </article>
              </details>
            )}
            {mod === "templates" && (
              <>
                <p>Insert a variable in the message</p>
                <div className={s.formActions}>
                  {[
                    ...(values.event === "support_response"
                      ? ["support_reply"]
                      : []),
                    "passenger_name",
                    "booking_id",
                    "pickup_location",
                    "drop_location",
                    "travel_date",
                    "travel_time",
                    "driver_name",
                    "driver_phone",
                    "vehicle_number",
                    "vehicle_type",
                  ].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setValues((old) => ({
                          ...old,
                          body: (old.body || "") + " {{" + v + "}}",
                        }))
                      }
                    >
                      {v.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
                <label>
                  Allowlisted test recipient
                  <input type="email" name="recipient" />
                </label>
                {preview && (
                  <>
                    <label>
                      Preview size
                      <select
                        value={mobilePreview ? "Mobile" : "Desktop"}
                        onChange={(e) =>
                          setMobilePreview(e.target.value === "Mobile")
                        }
                      >
                        <option>Desktop</option>
                        <option>Mobile</option>
                      </select>
                    </label>
                    <iframe
                      style={{ maxWidth: mobilePreview ? 360 : "100%" }}
                      className={s.mailPreview}
                      sandbox=""
                      title="Sample email preview"
                      srcDoc={preview}
                    />
                  </>
                )}
              </>
            )}
            <div className={s.formActions}>
              <button
                disabled={busy}
                className={s.primary}
                value={
                  mod === "pricing"
                    ? "propose"
                    : mod === "templates" || mod === "content"
                      ? "draft"
                      : "save"
                }
              >
                {mod === "templates"
                  ? "Save new version"
                  : mod === "content"
                    ? "Save draft"
                    : "Save"}
              </button>
              {mod === "content" && allowed("approve") && (
                <button
                  value="publish"
                  onClick={(e) => {
                    if (
                      !confirm(
                        "Publish these changes to the passenger website?",
                      )
                    )
                      e.preventDefault();
                  }}
                >
                  Publish changes
                </button>
              )}
              {mod === "templates" && (
                <>
                  <button value="preview">Preview</button>
                  <button value="test" disabled={busy}>
                    Queue test email
                  </button>
                </>
              )}
              <button type="button" onClick={() => setEditing(false)}>
                Close
              </button>
            </div>
          </form>
          {mod === "reviews" && allowed("edit") && (editingReview || record) && (
            <ReviewPhotoManager
              record={(editingReview || record)!}
              mayDelete={allowed("delete")}
              onChange={(revision, hasPhoto) =>
                setEditingReview((current) => current ? { ...current, revision, has_photo: Number(hasPhoto) } : current)
              }
            />
          )}
        </Panel>
      )}
      {!editing && (
        <>
          {record && (
            <Panel
              title={String(
                record.name ||
                  record.service ||
                  record.subject ||
                  record.registration ||
                  (mod === "content" && contentLabels[String(record.id)]) ||
                  settingLabels[String(record.id)] ||
                  record.id,
              )}
              action={
                <Link className={s.ref} href={url({ id: "" })}>
                  Back to list
                </Link>
              }
            >
              {driverPhoto && <img className={layout.portrait} alt={String(record.name)}
                src={"/api/operations/drivers/documents?preview=1&id=" + encodeURIComponent(String(driverPhoto.id))} />}
              <dl className={s.fields}>
                {Object.keys(record)
                  .filter(
                    (key) =>
                      ![
                        "has_photo",
                        "revision",
                        "rules",
                        "presentation",
                      ].includes(key),
                  )
                  .map((k) => (
                    <div key={k}>
                      <dt>{title(k)}</dt>
                      <dd>{val(record, k)}</dd>
                    </div>
                  ))}
              </dl>
              {mod === "reviews" &&
                allowed("edit") &&
                record.moderation === "Approved" &&
                !!record.allow_publication && (
                  <form
                    className={s.moduleFilter}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      void submit({
                        action: "placement",
                        id: record.id,
                        revision: record.revision,
                        values: {
                          featured: form.has("featured") ? 1 : 0,
                          display_order: form.get("display_order"),
                        },
                      });
                    }}
                  >
                    <label>
                      Homepage order
                      <input
                        type="number"
                        name="display_order"
                        min="0"
                        max="9999"
                        defaultValue={Number(record.display_order)}
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="featured"
                        defaultChecked={!!record.featured}
                      />
                      Featured review
                    </label>
                    <button disabled={busy}>Save placement</button>
                  </form>
                )}
              {mod === "pricing" && record.rules && (
                <div className={s.workForm}>
                  <h3>Fare rules (INR)</h3>
                  {Object.entries(JSON.parse(String(record.rules))).map(
                    ([key, value]) =>
                      key === "promotion" &&
                      typeof value === "object" &&
                      value ? (
                        <div key={key}>
                          <h3>Promotion</h3>
                          {Object.entries(value).map(([k, v]) => (
                            <p key={k}>
                              {title(k)} · {String(v ?? "Unlimited")}
                            </p>
                          ))}
                        </div>
                      ) : key === "route_fares" ? (
                        Object.entries(value as Record<string, number>).map(
                          ([route, amount]) => (
                            <p key={route}>
                              {data.choices?.find((row) => row.id === route)
                                ?.label || route}{" "}
                              · ₹{amount}
                            </p>
                          ),
                        )
                      ) : (
                        <p key={key}>
                          {title(key)} · ₹{String(value)}
                        </p>
                      ),
                  )}
                </div>
              )}
              <div className={s.formActions}>
                {mod === "integrations" && allowed("edit") && (
                  <button
                    disabled={busy}
                    onClick={() => submit({ action: "check", id: record.id })}
                  >
                    {busy ? "Checking…" : "Test connection"}
                  </button>
                )}
                {record.template_id && (!actor || can(actor, "templates")) && (
                  <Link
                    className={s.ref}
                    href={
                      "/admin/templates?id=" +
                      encodeURIComponent(String(record.template_id))
                    }
                  >
                    View template
                  </Link>
                )}
                {mod === "integrations" &&
                  (record.group === "email" || record.group === "whatsapp") &&
                  (!actor || can(actor, "settings")) && (
                    <Link
                      className={s.ref}
                      href={"/admin/settings?section=" + record.group}
                    >
                      Configuration
                    </Link>
                  )}
                {record.booking_id && mayReadBookings && (
                  <Link
                    className={s.ref}
                    href={
                      "/admin/bookings/" +
                      encodeURIComponent(String(record.booking_id))
                    }
                  >
                    View booking
                  </Link>
                )}
                {allowed("edit") && fields[fieldSet] && mod !== "pricing" && (
                  <button
                    onClick={() =>
                      edit(
                        mod === "content" &&
                          data.history?.[0]?.state === "Draft"
                          ? data.history[0]
                          : record,
                      )
                    }
                  >
                    {mod === "templates" ? "Revise template" : "Edit details"}
                  </button>
                )}
                {mod === "reviews" && (
                  <>
                    {!!record.has_photo && (
                      <a
                        className={s.ref}
                        href={
                          "/api/testimonials/" +
                          record.id +
                          "/photo?scope=staff"
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        View submitted photo
                      </a>
                    )}
                    {allowed("approve") &&
                      ["approve", "reject"].map((choice) => (
                        <button
                          key={choice}
                          disabled={
                            busy ||
                            (choice === "approve" && !isEnabled(record.allow_publication))
                          }
                          onClick={() => {
                            if (
                              window.confirm(
                                choice === "approve"
                                  ? "Publish this review on the homepage?"
                                  : "Reject this review and remove it from the homepage?",
                              )
                            )
                              void submit({
                                action: choice,
                                id: record.id,
                                revision: record.revision,
                              });
                          }}
                        >
                          {choice === "approve"
                            ? "Approve review"
                            : "Reject review"}
                        </button>
                      ))}
                  </>
                )}
                {mod === "content" &&
                  allowed("delete") &&
                  !!record.published && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm("Restore the standard website copy?")
                        )
                          void submit({
                            action: "unpublish",
                            id: record.id,
                            revision: record.revision,
                          });
                      }}
                    >
                      Restore standard copy
                    </button>
                  )}
                {mod === "pricing" &&
                  allowed("approve") &&
                  record.status === "Proposed" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm("Approve this fare for passenger bookings?")
                        )
                          void submit({
                            action: "approve",
                            id: record.id,
                            reason,
                          });
                      }}
                    >
                      Approve fare
                    </button>
                  )}
                {mod === "templates" &&
                  allowed("delete") &&
                  !!record.active && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit({ action: "deactivate", id: record.id })
                      }
                    >
                      {record.event === "custom"
                        ? "Deactivate template"
                        : "Use standard template"}
                    </button>
                  )}
                {mod === "templates" &&
                  allowed("approve") &&
                  !record.active && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        submit({ action: "activate", id: record.id })
                      }
                    >
                      Publish this version
                    </button>
                  )}
                {mod === "notifications" &&
                  ["Queued", "Failed"].includes(String(record.status)) && (
                    <button
                      disabled={busy}
                      onClick={() => submit({ action: "retry", id: record.id })}
                    >
                      Retry email
                    </button>
                  )}
              </div>
            </Panel>
          )}
          {record && mod === "content" && (
            <Panel title="Version history">
              <Table
                rows={data.history || []}
                cols={["version", "state", "title", "actor", "created_at"]}
                previewLabel="Content version"
              />
            </Panel>
          )}
          {record && mod === "audit" && !!data.related?.length && (
            <Panel title="Change details">
              <Table
                rows={data.related}
                cols={["before_values", "after_values"]}
              />
            </Panel>
          )}
          {record && mod === "support" && (
            <ResourceDocuments
              resource="support"
              owner={String(record.id)}
              documents={data.attachments || []}
              mayApprove={false}
              mayEdit={allowed("edit")}
            />
          )}
          {record && mod === "support" && allowed("create") && (
            <Panel title="Conversation">
              <form
                className={s.workForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const action = String(fd.get("kind"));
                  if (
                    action === "reply" &&
                    !confirm("Queue this reply for delivery to the passenger?")
                  )
                    return;
                  void submit({
                    action,
                    id: record.id,
                    revision: record.revision,
                    values: { message: fd.get("message") },
                  });
                }}
              >
                <label>
                  Message type
                  <select name="kind">
                    <option value="note">Internal note</option>
                    {!!record.email && (
                      <option value="reply">Email reply to passenger</option>
                    )}
                  </select>
                </label>
                <label>
                  Message
                  <textarea
                    name="message"
                    required
                    minLength={3}
                    maxLength={2500}
                  />
                </label>
                <button className={s.quietButton} disabled={busy}>
                  Save message
                </button>
              </form>
            </Panel>
          )}
          {record &&
            mod === "passengers" &&
            allowed(record.status === "Blocked" ? "edit" : "delete") && (
              <Panel title="Account access">
                <form
                  className={s.workForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const action =
                      record.status === "Blocked" ? "unblock" : "block";
                    if (
                      window.confirm(
                        action === "block"
                          ? "Block this passenger and end their current sessions?"
                          : "Restore access for this passenger?",
                      )
                    )
                      void submit({
                        id: record.id,
                        revision: record.revision,
                        reason,
                        action,
                      });
                  }}
                >
                  <label>
                    Reason for access change
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      required
                      minLength={3}
                      maxLength={500}
                    />
                  </label>
                  <button className={s.quietButton} disabled={busy}>
                    {record.status === "Blocked"
                      ? "Restore account access"
                      : "Block account"}
                  </button>
                </form>
              </Panel>
            )}
          {record &&
            mod === "templates" &&
            record.event === "custom" &&
            !!record.active && (
              <Panel title="Send to a booked passenger">
                <form
                  className={s.workForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const id = String(
                      new FormData(e.currentTarget).get("booking_id"),
                    ).trim();
                    if (
                      window.confirm(
                        "Queue this template for the passenger on booking " +
                          id +
                          "?",
                      )
                    )
                      void submit({
                        action: "sendCustom",
                        id: record.id,
                        values: { booking_id: id },
                      });
                  }}
                >
                  <label>
                    Booking reference
                    <input name="booking_id" required />
                  </label>
                  <button className={s.quietButton} disabled={busy}>
                    Queue email
                  </button>
                </form>
              </Panel>
            )}
          {record && mod === "staff" && roles.includes(record.role as Role) && (
            <Panel title="Module access">
              <p className={s.note}>
                {modules
                  .filter(([slug]) =>
                    can(
                      {
                        id: String(record.id),
                        name: String(record.name),
                        role: record.role as Role,
                        permissions: data.profilePermissions,
                      },
                      slug,
                    ),
                  )
                  .map(([, label]) => label)
                  .join(" · ")}
              </p>
            </Panel>
          )}
          {mod === "notifications" && record && !!data.related?.length && (
            <Panel title="Provider receipts">
              <Table rows={data.related} cols={["kind", "created_at"]} />
            </Panel>
          )}
          {data.passengerStats && (
            <Panel title="Booking statistics">
              <Table
                rows={[data.passengerStats]}
                cols={["bookings", "completed", "cancelled", "upcoming"]}
              />
            </Panel>
          )}
          {data.activity && (
            <Panel title="Activity history">
              <Table
                rows={data.activity}
                cols={["created_at", "actor", "action", "target", "reason"]}
              />
            </Panel>
          )}
          {data.performance && (
            <Panel
              title={
                mod === "drivers" ? "Driver performance" : "Vehicle utilization"
              }
            >
              <Table
                rows={[data.performance]}
                cols={[
                  "trips",
                  "completed",
                  "cancelled",
                  "reassigned",
                  "reserved",
                ]}
              />
            </Panel>
          )}
          {record && mod === "vehicles" && (
            <Panel title="Maintenance history">
              <Table
                rows={data.maintenance || []}
                cols={[
                  "serviced_on",
                  "service_type",
                  "description",
                  "cost_inr",
                  "next_service_on",
                  "actor",
                ]}
                previewLabel="Service record"
              />
              <form
                className={s.workForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit({
                    action: "logService",
                    id: record.id,
                    values: Object.fromEntries(
                      new FormData(event.currentTarget),
                    ),
                  });
                }}
              >
                <div className={s.formGrid}>
                  <label>
                    Service date
                    <input type="date" name="serviced_on" required />
                  </label>
                  <label>
                    Service type
                    <select name="service_type">
                      <option>General</option>
                      <option>Scheduled service</option>
                      <option>Repair</option>
                      <option>Inspection</option>
                    </select>
                  </label>
                  <label>
                    Supporting document
                    <select name="document_id">
                      <option value="">None</option>
                      {data.related?.map((doc) => (
                        <option key={String(doc.id)} value={String(doc.id)}>
                          {doc.file_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Service cost (INR)
                    <input type="number" name="cost_inr" min="0" />
                  </label>
                  <label>
                    Next service (optional)
                    <input type="date" name="next_service_on" />
                  </label>
                </div>
                <label>
                  Work completed
                  <textarea
                    name="description"
                    minLength={3}
                    maxLength={1200}
                    required
                  />
                </label>
                <button className={s.quietButton} disabled={busy}>
                  Record service
                </button>
              </form>
            </Panel>
          )}
          {record && (mod === "drivers" || mod === "vehicles") && (
            <ResourceDocuments
              mayEdit={allowed("edit")}
              mayApprove={allowed("approve")}
              resource={mod}
              owner={String(record.id)}
              documents={data.related || []}
            />
          )}
          {record && ["support", "staff", "passengers"].includes(mod) && (
            <Panel
              title={
                mod === "staff"
                  ? "Staff activity"
                  : mod === "support"
                    ? "Case notes and resolution history"
                    : "Passenger feedback"
              }
            >
              <Table
                timeZone={data.timeZone}
                rows={data.related || []}
                cols={Object.keys(data.related?.[0] || {})}
              />
            </Panel>
          )}
          {record &&
            data.history &&
            [
              "drivers",
              "vehicles",
              "notifications",
              "airports",
              "passengers",
              "support",
            ].includes(mod) && (
              <Panel
                title={
                  mod === "support"
                    ? "Linked ride"
                    : mod === "notifications"
                      ? "Delivery attempts"
                      : mod === "airports"
                        ? "Recent usage"
                        : mod === "passengers"
                          ? "Passenger bookings"
                          : "Trip schedule and history"
                }
              >
                <Table
                  rows={data.history}
                  cols={Object.keys(data.history[0] || {})}
                  href={
                    mayReadBookings && mod !== "notifications"
                      ? (r) =>
                          "/admin/bookings/" +
                          encodeURIComponent(String(r.booking_id || r.id))
                      : undefined
                  }
                />
              </Panel>
            )}
          {data.deliveryConfigured === false && (
            <p className={s.formMessage}>
              Email is queued until a Resend API key and verified sender are
              configured.
            </p>
          )}
          {data.liveRates && section && (
            <FareView
              section={section}
              rates={data.liveRates}
              rules={data.fareRules || {}}
              routes={data.serviceRoutes || []}
            />
          )}
          {data.liveRates && !section && (
            <Panel title="Current booking estimates">
              <Table
                rows={Object.entries(data.liveRates).map(
                  ([category, fare]) => ({
                    category,
                    fare,
                  }),
                )}
                cols={["category", "fare"]}
              />
            </Panel>
          )}
          {mod === "templates" && !record && !editing && (
            <Panel
              title="Standard messages"
              sub="Each event starts with an Airlane template. Select one to customize it."
            >
              <div className={s.workForm}>
                {data.defaults?.map((t) => (
                  <button
                    className={s.quietButton}
                    key={String(t.event)}
                    onClick={() => edit(t)}
                  >
                    {t.subject}
                  </button>
                ))}
              </div>
            </Panel>
          )}
          {roleMatrix && (
            <Panel title="Roles & module-level access">
              <PermissionMatrix
                rows={data.rows || []}
                onSave={submit}
                busy={busy}
              />
            </Panel>
          )}
          {!record && !roleMatrix && (
            <Panel
              title={mod === "integrations" ? "Connected services" : "Records"}
              sub={mod === "integrations" && data.checkedAt
                ? "Checked " + new Date(data.checkedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST"
                : undefined}
              hideHeader={mod !== "integrations"}
              className={mod === "integrations" ? "" : s.tablePanel}
            >
              {mod === "integrations" ? (
                <div className={layout.services}>
                  {data.rows?.map((r) => (
                    <button
                      key={String(r.id)}
                      onClick={() => setServicePreview(r)}
                    >
                      <strong>{r.service}</strong>
                      <span>{r.status}</span>
                      <small>{r.detail}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <Table
                  previewLabel={
                    listTitles[fieldSet] ||
                    modules.find((m) => m[0] === mod)![1]
                  }
                  emptyTitle={mod === "notifications" ? "No communications yet" : mod === "audit" ? "No activity recorded yet" : mod === "reviews" ? "No passenger submissions yet" : "No records found"}
                  emptyDescription={mod === "notifications"
                    ? "Delivery history will appear here after Airlane sends a booking, assignment, or update message."
                    : mod === "reviews"
                      ? "Add a testimonial or review a passenger submission. Approved reviews with consent appear on the public website."
                    : mod === "reports"
                      ? "No report rows match the selected date range or filters. Try widening the range."
                      : "There are no records in this view yet. Adjust the filters or search again to check for matching records."}
                  passengerPreview={mod === "passengers"}
                  passengerVehicles={data.passengerVehicles}
                  timeZone={data.timeZone}
                  rows={data.rows || []}
                  cols={
                    mod === "reviews"
                      ? display.reviews
                      : mod === "reports"
                      ? reportTypes[reportKind].columns
                      : staffLog
                        ? display.audit
                        : mod === "content" && section === "seo"
                          ? ["id", "seo_title", "seo_description", "published"]
                          : display[fieldSet] || []
                  }
                  href={
                    mod === "reports" &&
                    (!mayReadBookings || reportKind !== "bookings")
                      ? undefined
                      : mod === "reports"
                        ? (r) =>
                            "/admin/bookings?date=" +
                            r.date +
                            "&status=" +
                            r.status +
                            "&vehicle=" +
                            encodeURIComponent(String(r.vehicle))
                        : staffLog
                          ? undefined
                          : (r) => url({ id: String(r.id) })
                  }
                  rowActions={mod === "reviews" ? (r) => (
                    <>
                      {allowed("edit") && <button type="button" className={s.quietButton} onClick={() => edit(r)}>Edit</button>}
                      {allowed("delete") && <button type="button" className={s.removeButton} disabled={busy} onClick={() => {
                        if (window.confirm("Remove this testimonial permanently?"))
                          void submit({ action: "delete", id: r.id, revision: r.revision });
                      }}>Remove</button>}
                    </>
                  ) : undefined}
                />
              )}
            </Panel>
          )}
          {data.total !== undefined &&
            data.total > (data.pageSize || 30) &&
            !record && (
              <div className={s.formActions}>
                {(data.page || 1) > 1 && (
                  <Link href={url({ page: String(data.page! - 1) })}>
                    Previous
                  </Link>
                )}
                <span>Page {data.page}</span>
                {data.page! * (data.pageSize || 30) < data.total && (
                  <Link href={url({ page: String(data.page! + 1) })}>Next</Link>
                )}
              </div>
            )}
        </>
      )}
    </div>
  );
}

function ReviewPhotoManager({
  record,
  mayDelete,
  onChange,
}: {
  record: Row;
  mayDelete: boolean;
  onChange: (revision: number, hasPhoto: boolean) => void;
}) {
  const [hasPhoto, setHasPhoto] = useState(Boolean(record.has_photo));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const photoUrl = `/api/testimonials/${encodeURIComponent(String(record.id))}/photo?scope=staff&v=${record.revision}`;

  async function changePhoto(method: "PUT" | "DELETE") {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      let response: Response;
      if (method === "PUT") {
        if (!file) throw new Error("Choose a JPG, PNG or WebP photo first.");
        if (file.size > maxTestimonialPhotoBytes) throw new Error("Choose a photo that is 4 MB or smaller.");
        const form = new FormData();
        form.set("photo", file);
        form.set("revision", String(record.revision));
        response = await fetch(`/api/testimonials/${encodeURIComponent(String(record.id))}/photo`, { method, body: form });
      } else {
        response = await fetch(`${photoUrl}&revision=${record.revision}`, { method });
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not update the photo.");
      const updated = !hasPhoto || method === "PUT";
      setHasPhoto(updated);
      setFile(null);
      setMessage(method === "PUT" ? "Profile photo saved." : "Profile photo removed.");
      onChange(Number(record.revision) + 1, updated);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.reviewPhotoManager} aria-label="Passenger profile photo">
      <div>
        <h3>Profile photo</h3>
        <p>Optional JPG, PNG or WebP image, up to 4 MB.</p>
      </div>
      {hasPhoto && (
        <img className={s.reviewEditorPhoto} src={photoUrl} alt={`${String(record.first_name || "Passenger")} profile photo`} />
      )}
      <label className={s.reviewPhotoUpload}>
        {hasPhoto ? "Choose replacement photo" : "Choose profile photo"}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] || null)} />
      </label>
      {file && <span className={s.reviewPhotoFilename}>{file.name}</span>}
      <div className={s.rowActions}>
        <button type="button" className={s.quietButton} disabled={busy || !file} onClick={() => void changePhoto("PUT")}>
          {busy ? "Saving…" : "Upload photo"}
        </button>
        {hasPhoto && mayDelete && <button type="button" className={s.removeButton} disabled={busy} onClick={() => {
          if (window.confirm("Delete this profile photo?")) void changePhoto("DELETE");
        }}>Delete photo</button>}
      </div>
      {message && <p className={s.reviewPhotoMessage} role="status">{message}</p>}
    </section>
  );
}
