import { checkIntegration } from "./integration-check";
import { invite } from "./staff-invitations";
import { auditSnapshot } from "./audit-snapshot";
import {
  directorySources,
  directoryFilters,
  metricQuery,
} from "./directory-query";
import { serviceNow } from "../operations-filters";
import { serviceChange } from "./service-actions";
import { report } from "./reports";
import { integrationStatus } from "./integrations";
import { sections, settingSections } from "./module-sections";
import type { FareRules, ServiceRoute } from "./fare";
import { z } from "zod";
import {
  transaction,
  requireValue,
  Problem,
  now,
  audit,
  type Row,
  type Tx,
} from "./db";
import {
  actions,
  can,
  modules,
  requiredPermission,
  eventKinds,
  roles,
  type Actor,
  type Module,
} from "./modules";
import { vehicleTypes, prices } from "../booking-schema";
import { getSupportContacts } from "../support-contacts";
import { defaultTemplate, preview, emailHtml } from "./templates";
import { enqueue } from "./email";
import { dispatchDetails, changeDispatch } from "./dispatch";
import { hashPassword } from "./password";
const short = z.string().trim().min(1).max(160),
  notes = z.string().trim().max(2000).default(""),
  phone = z.string().regex(/^\+[1-9]\d{7,14}$/),
  clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .nullish()
  .transform((v) => v || null);
const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z.number().int().min(min).max(max).nullable(),
  );
const directory = {
  passengers: z.object({
    name: short,
    phone: z.string().regex(/^\+91[6-9]\d{9}$/),
    email: z
      .union([z.email().max(254), z.literal("")])
      .default("")
      .transform((s) => s.toLowerCase()),
  }),
  locations: z.object({
    area_id: z
      .string()
      .max(80)
      .nullish()
      .transform((v) => v || null),
    name: short,
    kind: z.enum([
      "Airport",
      "Hotel",
      "Railway Station",
      "Bus Station",
      "City Area",
      "Business District",
      "Other",
    ]),
    city: short,
    address: short,
    latitude: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().min(-90).max(90).nullable(),
    ),
    longitude: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().min(-180).max(180).nullable(),
    ),
    status: z.enum(["Active", "Inactive"]),
  }),
  areas: z.object({
    name: short,
    city: short,
    description: notes,
    status: z.enum(["Active", "Inactive"]),
  }),
  routes: z.object({
    airport_id: short,
    location_id: z
      .string()
      .max(80)
      .nullish()
      .transform((v) => v || null),
    city: short,
    location: short,
    distance_km: z.coerce.number().positive().max(10000),
    travel_minutes: z.coerce.number().int().positive().max(10080),
    status: z.enum(["Active", "Inactive"]),
  }),
  drivers: z.object({
    name: short,
    email: z.union([z.email().max(254), z.literal("")]).default(""),
    phone,
    whatsapp: phone,
    address: notes,
    licence_class: notes,
    licence_authority: notes,
    licence_issue: optionalDate,
    licence: short.transform((v) => v.toUpperCase()),
    licence_expiry: z.iso.date(),
    shift_start: clock,
    shift_end: clock,
    vehicle_id: z
      .string()
      .max(80)
      .optional()
      .transform((v) => v || null),
    status: z.enum(["Active", "Off duty", "Inactive"]),
    notes,
  }),
  vehicles: z.object({
    registration: short.transform((v) => v.toUpperCase().replace(/\s/g, "")),
    model: short,
    manufacturer: notes,
    colour: notes,
    fuel: notes,
    model_year: optionalNumber(1900, new Date().getFullYear() + 2),
    seats: optionalNumber(1, 100),
    luggage: optionalNumber(0, 100),
    insurance_expiry: optionalDate,
    permit_expiry: optionalDate,
    category: z.enum(vehicleTypes),
    status: z.enum(["Active", "Maintenance", "Inactive"]),
    notes,
  }),
  airports: z.object({
    name: short,
    code: z.string().trim().max(10).default(""),
    city: notes,
    country: notes,
    address: notes,
    meeting_point: short,
    area: short,
    status: z.enum(["Active", "Inactive"]),
  }),
  staff: z.object({
    name: short,
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    role: z.enum(roles),
    department: notes,
    status: z.enum(["Active", "Inactive"]),
  }),
  support: z.object({
    status: z.enum(["Open", "In progress", "Resolved"]),
    priority: z.enum(["Low", "Normal", "High", "Urgent"]).optional(),
    resolution: notes,
    owner: z
      .string()
      .max(80)
      .optional()
      .transform((v) => v || null),
    booking_id: z
      .string()
      .trim()
      .max(64)
      .optional()
      .transform((v) => v || null),
  }),
};
export async function config(tx: Tx) {
  const terminals = await tx.rows(
    "SELECT name,meeting_point,area FROM airports WHERE status='Active' ORDER BY name",
  );
  const fares = { ...prices };
  const rules: Record<string, FareRules> = {};
  for (const r of await tx.rows(
    "SELECT id,category,status,fare,rules,(SELECT COUNT(*) FROM fare_redemptions x WHERE x.rate_id=rates.id) AS redemptions FROM rates WHERE status IN ('Active','Scheduled') ORDER BY CASE WHEN status='Active' THEN 0 ELSE 1 END,id",
  )) {
    const rule: FareRules = JSON.parse(String(r.rules));
    rule.rateId = String(r.id);
    if (rule.promotion) rule.promotion.used = Number(r.redemptions);
    if (r.status === "Scheduled" && rule.starts_on && rule.ends_on) {
      const row = (rules[String(r.category)] ??= {});
      (row.windows ??= []).push({
        from: rule.starts_on,
        to: rule.ends_on,
        base: Number(r.fare),
        rule,
      });
    } else {
      fares[r.category as keyof typeof fares] = Number(r.fare);
      rules[String(r.category)] = rule;
    }
  }
  const routes = await tx.rows(
    "SELECT r.id,a.name AS airport,COALESCE(l.name,r.location) AS location,COALESCE(l.city,r.city) AS city,r.distance_km,r.travel_minutes FROM service_routes r JOIN airports a ON a.id=r.airport_id LEFT JOIN directory_locations l ON l.id=r.location_id LEFT JOIN service_areas s ON s.id=l.area_id WHERE r.status='Active' AND a.status='Active' AND (l.id IS NULL OR l.status='Active') AND (s.id IS NULL OR s.status='Active') ORDER BY r.city,r.location",
  );
  const settings = Object.fromEntries(
    (await tx.rows("SELECT id,value FROM settings")).map((r) => [
      String(r.id),
      String(r.value),
    ]),
  );
  const contacts = getSupportContacts();
  return {
    prices: fares,
    rules,
    routes: routes as unknown as ServiceRoute[],
    taxPercent: Number(settings.tax_percent || 5),
    company: settings.company || "Airlane",
    businessAddress: settings.business_address || "",
    companyWebsite: settings.company_website || "",
    companyDescription: settings.company_description || "",
    cutoffMinutes: Number(settings.cutoff_minutes || 0),
    vehicleTypes,
    terminals,
    airports: terminals.map((r) => String(r.name)),
    ...contacts,
    supportEmail: settings.supportEmail || contacts.supportEmail,
    supportPhone: settings.supportPhone || contacts.supportPhone,
    whatsapp: settings.whatsapp || contacts.whatsapp,
  };
}
const tables: Partial<Record<Module, [string, string, string, string]>> = {
  reviews: [
    "testimonials",
    "id,first_name,rating,story,allow_publication,moderation,featured,display_order,CASE WHEN photo_webp IS NULL THEN 0 ELSE 1 END AS has_photo,created_at,revision",
    "first_name,story,moderation",
    "created_at DESC",
  ],
  content: ["site_content", "*", "id,title,body", "id"],
  drivers: ["drivers", "*", "id,name,phone,licence,email", "name"],
  vehicles: ["vehicles", "*", "id,registration,model,category", "registration"],
  airports: ["airports", "*", "name,meeting_point,area", "name"],
  staff: [
    "staff_profiles",
    "id,name,email,role,department,status,invitation_status,last_activity,joined_at,revision",
    "id,name,email,role,department",
    "name",
  ],
  passengers: [
    "passengers",
    "id,name,email,phone,status,created_at,booking_count,completed_trips,last_trip,last_activity,revision",
    "id,name,email,phone",
    "name",
  ],
  support: [
    "support_cases",
    "*",
    "id,name,phone,topic,status,booking_id",
    "created_at DESC",
  ],
  notifications: [
    "notification_outbox",
    "id,booking_id,passenger_name,channel,kind,recipient,status,template_version,attempts,created_at,last_error",
    "id,booking_id,recipient,status,kind,passenger_name",
    "created_at DESC",
  ],
  templates: [
    "notification_templates",
    "*",
    "event,subject",
    "created_at DESC",
  ],
  pricing: ["rates", "*", "category,status", "created_at DESC"],
  audit: [
    "audit_events",
    "*",
    "id,actor,staff_name,action,target",
    "created_at DESC",
  ],
  dispatch: [
    "bookings",
    "id,name,vehicle,date,time,CASE WHEN status='Assigned' AND trip_started_at IS NOT NULL THEN 'In progress' ELSE status END AS status,revision",
    "id,name,status",
    "date DESC,time",
  ],
};
const staffActivity =
  "(actor='bootstrap' OR actor IN (SELECT id FROM staff_profiles))";
const auditSections: Record<string, string> = {
  admin: staffActivity,
  bookings:
    "(action LIKE 'booking.%' OR action IN ('assignment','reassignment','release','cancellation','completion','trip.started'))",
  assignments: "action IN ('assignment','reassignment','release')",
  pricing: "action LIKE 'pricing.%'",
  passengers: "(action LIKE 'passenger.%' OR action LIKE 'passengers.%')",
  system:
    "(action LIKE 'settings.%' OR action LIKE 'staff.%' OR action LIKE 'templates.%' OR action LIKE 'notifications.%' OR action LIKE 'content.%' OR action LIKE 'reports.%')",
};
export async function moduleData(
  mod: Module,
  params: URLSearchParams,
  actor: Actor,
  exportAll = false,
) {
  return transaction(async (tx) => {
    const q = (params.get("q") || "").trim().slice(0, 120),
      id = params.get("id") || "",
      page = Math.min(
        100000,
        Math.max(1, Number.parseInt(params.get("page") || "1") || 1),
      );
    const section = params.get("section") || "";
    if (section)
      requireValue(
        Object.hasOwn(sections[mod] || {}, section),
        "Choose a valid module view.",
      );
    if (mod === "dispatch" && id)
      return { dispatch: await dispatchDetails(tx, id) };
    if (mod === "reports") return report(tx, params);
    if (mod === "integrations") {
      const services = await integrationStatus(tx);
      const checks = await tx.rows("SELECT * FROM integration_checks");
      const checked_at = now();
      const rows = services
        .filter(
          (service) =>
            !section ||
            (section === "external"
              ? service.external
              : service.group === section),
        )
        .map(({ external, ...item }) => {
          const id = item.service.toLowerCase().replaceAll(" ", "-"),
            check = checks.find((c) => c.service === id);
          return {
            ...item,
            id,
            last_checked: check?.checked_at || null,
            check_result: check?.result || "Not tested",
            check_detail: check?.detail || null,
          };
        });
      const record = rows.find((r) => r.id === id);
      if (id) requireValue(record, "Integration unavailable.", 404);
      return { rows, record, checkedAt: checked_at };
    }
    if (mod === "staff" && section === "access" && !id)
      return {
        rows: await tx.rows(
          "SELECT role,module,permissions FROM role_permissions",
        ),
      };
    if (mod === "settings") {
      const [current, stored] = await Promise.all([
        config(tx),
        tx.rows("SELECT * FROM settings"),
      ]);
      return {
        rows: [
          "company",
          "business_address",
          "company_website",
          "company_description",
          "page_size",
          "cutoff_minutes",
          "dashboard_days",
          "tax_percent",
          "currency",
          "time_zone",
          "reservation_minutes",
          "supportPhone",
          "supportEmail",
          "email_reply_to",
          "whatsapp",
        ]
          .filter((key) => !section || settingSections[section]?.includes(key))
          .map(
            (id) =>
              stored.find((r) => r.id === id) || {
                id,
                value:
                  (
                    {
                      company: current.company,
                      business_address: "",
                      company_website: "",
                      company_description: "",
                      page_size: 30,
                      cutoff_minutes: 0,
                      dashboard_days: 7,
                      tax_percent: current.taxPercent,
                      currency: "INR",
                      time_zone: "Asia/Kolkata",
                      email_reply_to: "",
                      reservation_minutes: 120,
                    } as Record<string, string | number>
                  )[id] ?? current[id as keyof typeof current],
                revision: 0,
              },
          ),
      };
    }
    const routes = mod === "airports" && params.get("view") === "routes";
    const staffLog = mod === "staff" && section === "activity" && !id;
    const placeView = mod === "airports" ? params.get("view") : "";
    const placeSource =
      placeView === "areas"
        ? ["service_areas", "*", "name,city,description", "city,name"]
        : placeView === "locations"
          ? ["directory_locations", "*", "name,city,kind,address", "city,name"]
          : null;
    const def =
      placeSource ||
      (routes
        ? ["service_routes", "*", "city,location,status", "city,location"]
        : tables[staffLog ? "audit" : mod]);
    requireValue(def, "Unknown module.", 404);
    const [base, columns, search, order] = def;
    const view = placeSource
      ? placeView!
      : staffLog
        ? "audit"
        : routes
          ? "routes"
          : mod;
    const table = directorySources[view] || base;
    const day = serviceNow().date;
    const advanced = directoryFilters(view, params, day);
    const scoped = mod === "support" && actor.role === "Support";
    let condition = q
      ? " WHERE (" +
        search
          .split(",")
          .map((c) => "LOWER(" + c + ") LIKE ?")
          .join(" OR ") +
        ")"
      : "";
    const args: (string | number | null)[] = q
      ? search.split(",").map(() => "%" + q.toLowerCase() + "%")
      : [];
    for (const clause of advanced.conditions)
      condition += (condition ? " AND " : " WHERE ") + clause;
    args.push(...advanced.args);
    const sectionClauses: Record<string, Record<string, string>> = {
      notifications: {
        email: "channel='Email'",
        whatsapp: "channel='WhatsApp'",
        pending: "status IN ('Queued','Sending')",
        failed: "status IN ('Failed','Failed delivery','Bounced','Complaint')",
      },
      support: {
        open: "status='Open'",
        progress: "status='In progress'",
        resolved: "status='Resolved'",
      },
      reviews: {
        pending: "moderation='Pending'",
        approved: "moderation='Approved' AND allow_publication",
        rejected: "moderation='Rejected'",
        featured: "featured=1 AND moderation='Approved' AND allow_publication",
      },
    };
    const sectionFilter =
      sectionClauses[mod]?.[section] ||
      (mod === "audit"
        ? auditSections[section]
        : staffLog
          ? staffActivity
          : mod === "staff" && section === "admins"
            ? "role='Super Admin'"
            : mod === "content" && section === "seo"
              ? "id IN ('home','about','faqs','terms','privacy')"
              : "");
    if (sectionFilter)
      condition += (condition ? " AND " : " WHERE ") + sectionFilter;
    const filter = params.get("status");
    const statusField = mod === "reviews" ? "moderation" : "status";
    if (
      filter &&
      ([
        "reviews",
        "dispatch",
        "passengers",
        "pricing",
        "airports",
        "support",
        "vehicles",
        "drivers",
        "notifications",
      ].includes(mod) ||
        (mod === "staff" && !staffLog))
    ) {
      condition +=
        (condition ? " AND " : " WHERE ") +
        (mod === "dispatch" && filter === "In progress"
          ? "status='Assigned' AND trip_started_at IS NOT NULL"
          : statusField + "=?");
      if (!(mod === "dispatch" && filter === "In progress")) args.push(filter);
    }
    if (mod === "dispatch" && params.get("queue") === "pickups") {
      const service = new Date(Date.now() + 19800000).toISOString();
      condition +=
        (condition ? " AND " : " WHERE ") +
        "trip_type='Airport Pickup' AND status IN ('Confirmed','Assigned') AND trip_started_at IS NULL AND (date>? OR (date=? AND time>=?))";
      args.push(
        service.slice(0, 10),
        service.slice(0, 10),
        service.slice(11, 16),
      );
    }
    if (scoped) {
      condition +=
        (condition ? " AND " : " WHERE ") + "(owner=? OR owner IS NULL)";
      args.push(actor.id);
    }
    const pageSize = Number(
      (await tx.rows("SELECT value FROM settings WHERE id='page_size'"))[0]
        ?.value || 30,
    );
    const metrics = metricQuery(view, day);
    const [count] = await tx.rows(
      "SELECT COUNT(*) AS n" +
        (metrics.sql ? "," : "") +
        metrics.sql +
        " FROM " +
        table +
        condition,
      [...metrics.args, ...args],
    );
    if (exportAll)
      requireValue(
        mod === "audit" &&
          can(actor, mod, "export") &&
          Number(count.n) <= 50000,
        "Narrow the audit export to 50,000 events.",
        422,
      );
    const rows = await tx.rows(
      "SELECT " +
        columns +
        " FROM " +
        table +
        condition +
        " ORDER BY " +
        (mod === "dispatch" && params.get("queue") === "pickups"
          ? "date,time"
          : mod === "passengers" && params.get("sort") === "Newest registered"
            ? "CASE WHEN created_at IS NULL THEN 1 ELSE 0 END,created_at DESC"
            : mod === "passengers" && params.get("sort") === "Oldest registered"
              ? "CASE WHEN created_at IS NULL THEN 1 ELSE 0 END,created_at ASC"
              : mod === "passengers" && params.get("sort") === "Most bookings"
                ? "booking_count DESC"
                : mod === "passengers" &&
                    params.get("sort") === "Recent activity"
                  ? "CASE WHEN last_activity IS NULL THEN 1 ELSE 0 END,last_activity DESC"
                  : order) +
        (exportAll ? ",id" : ",id LIMIT ? OFFSET ?"),
      exportAll ? args : [...args, pageSize, (page - 1) * pageSize],
    );
    const [record] = id
      ? await tx.rows(
          "SELECT " +
            columns +
            " FROM " +
            table +
            " WHERE id=?" +
            (scoped ? " AND (owner=? OR owner IS NULL)" : ""),
          scoped ? [id, actor.id] : [id],
        )
      : [];
    if (id) requireValue(record, "Record not found.", 404);
    const passengerIds =
      mod === "passengers"
        ? [...new Set([...rows.map((row) => String(row.id)), ...(record ? [String(record.id)] : [])])]
        : [];
    const passengerVehicles = passengerIds.length
      ? await tx.rows(
          "SELECT b.passenger_id,a.vehicle_id,COALESCE(v.registration,'Not assigned') AS vehicle_number,COALESCE(v.model,b.vehicle) AS vehicle_model,COUNT(DISTINCT b.id) AS trips,MAX(b.date) AS last_used FROM bookings b LEFT JOIN booking_assignments a ON a.booking_id=b.id LEFT JOIN vehicles v ON v.id=a.vehicle_id WHERE b.passenger_id IN (" +
            passengerIds.map(() => "?").join(",") +
            ") GROUP BY b.passenger_id,a.vehicle_id,COALESCE(v.registration,'Not assigned'),COALESCE(v.model,b.vehicle) ORDER BY last_used DESC",
          passengerIds,
        )
      : [];
    let history: Row[] = [];
    let choices: Row[] = [];
    const locations = routes
      ? await tx.rows(
          "SELECT id,name AS label,city FROM directory_locations WHERE status='Active' ORDER BY city,name",
        )
      : undefined;
    const areas =
      placeView === "locations"
        ? await tx.rows(
            "SELECT id,name AS label FROM service_areas WHERE status='Active' ORDER BY city,name",
          )
        : undefined;
    if (routes)
      choices = await tx.rows(
        "SELECT id,name AS label FROM airports ORDER BY name",
      );
    if (mod === "pricing")
      choices = await tx.rows(
        "SELECT id,location AS label FROM service_routes WHERE status='Active' ORDER BY location",
      );
    if (mod === "drivers")
      choices = await tx.rows(
        "SELECT id,CASE WHEN status='Active' THEN registration ELSE registration || ' · ' || status END AS label FROM vehicles WHERE status='Active' OR id=? ORDER BY registration",
        [record?.vehicle_id ?? null],
      );
    if (mod === "support")
      choices = await tx.rows(
        "SELECT id,name AS label FROM staff_profiles WHERE status='Active' AND role IN ('Operations','Support','Booking','Super Admin') ORDER BY name",
      );
    if (scoped) choices = choices.filter((s) => s.id === actor.id);
    if (id && mod === "support" && record?.booking_id)
      history = await tx.rows(
        "SELECT id,date,time,pickup,drop_location,status FROM bookings WHERE id=?",
        [record.booking_id],
      );
    if (id && (mod === "drivers" || mod === "vehicles"))
      history = await tx.rows(
        "SELECT a.booking_id,b.name AS passenger,b.date,b.pickup,b.drop_location,b.vehicle,a.start_at,a.end_at,a.assigned_by,a.assigned_at,a.released_at,a.release_reason,CASE WHEN b.status='Assigned' AND b.trip_started_at IS NOT NULL THEN 'In progress' ELSE b.status END AS booking_status FROM booking_assignments a JOIN bookings b ON b.id=a.booking_id WHERE a." +
          (mod === "drivers" ? "driver_id" : "vehicle_id") +
          "=? ORDER BY start_at DESC LIMIT 100",
        [id],
      );
    if (id && mod === "passengers") {
      history = await tx.rows(
        "SELECT id,date,time,pickup,drop_location,status,driver_name,fare FROM bookings WHERE passenger_id=? ORDER BY date DESC,time DESC LIMIT 100",
        [id],
      );
      Object.assign(
        record,
        (
          await tx.rows(
            "SELECT preferences,locations FROM passengers WHERE id=?",
            [id],
          )
        )[0],
      );
    }
    if (id && mod === "notifications" && record.channel === "Email") {
      const [details] = await tx.rows(
        "SELECT subject,first_attempt,provider_id FROM notification_outbox WHERE id=?",
        [id],
      );
      const [template] = await tx.rows(
        "SELECT id FROM notification_templates WHERE event=? AND version=?",
        [record.kind, record.template_version],
      );
      Object.assign(record, details, { template_id: template?.id || null });
    }
    if (id && mod === "notifications")
      history = await tx.rows(
        "SELECT attempt,result,detail,created_at FROM delivery_attempts WHERE job_id=? ORDER BY attempt DESC",
        [id],
      );
    const activity =
      id && ["passengers", "drivers", "vehicles"].includes(mod)
        ? await tx.rows(
            "SELECT action,target,actor,reason,created_at FROM audit_events WHERE target=?" +
              (mod === "passengers"
                ? " OR target IN (SELECT id FROM bookings WHERE passenger_id=?)"
                : " OR target IN (SELECT booking_id FROM booking_assignments WHERE " +
                  (mod === "drivers" ? "driver_id" : "vehicle_id") +
                  "=?)") +
              " ORDER BY created_at DESC LIMIT 100",
            [id, id],
          )
        : undefined;
    const passengerStats =
      mod === "passengers" && id
        ? (
            await tx.rows(
              "SELECT COUNT(*) AS bookings,COUNT(CASE WHEN status='Completed' THEN 1 END) AS completed,COUNT(CASE WHEN status='Cancelled' THEN 1 END) AS cancelled,COUNT(CASE WHEN date>=? AND status IN ('Assigned','Confirmed') AND trip_started_at IS NULL THEN 1 END) AS upcoming FROM bookings WHERE passenger_id=?",
              [day, id],
            )
          )[0]
        : undefined;
    const performance =
      id && (mod === "drivers" || mod === "vehicles")
        ? (
            await tx.rows(
              "SELECT COUNT(DISTINCT a.booking_id) AS trips,COUNT(DISTINCT CASE WHEN e.kind='completion' AND e.created_at=a.released_at THEN a.booking_id END) AS completed,COUNT(DISTINCT CASE WHEN a.released_at IS NULL THEN a.booking_id END) AS reserved,COUNT(DISTINCT CASE WHEN e.kind='cancellation' THEN a.booking_id END) AS cancelled,COUNT(DISTINCT CASE WHEN e.kind='reassignment' THEN a.booking_id END) AS reassigned FROM booking_assignments a LEFT JOIN booking_events e ON e.booking_id=a.booking_id AND e.created_at=a.released_at WHERE a." +
                (mod === "drivers" ? "driver_id" : "vehicle_id") +
                "=?",
              [id],
            )
          )[0]
        : undefined;
    const maintenance =
      id && mod === "vehicles"
        ? await tx.rows(
            "SELECT serviced_on,service_type,description,cost_inr,next_service_on,document_id,actor FROM vehicle_service_records WHERE vehicle_id=? ORDER BY serviced_on DESC,created_at DESC LIMIT 100",
            [id],
          )
        : [];
    let related: Row[] = [];
    if (id && mod === "support")
      related = await tx.rows(
        "SELECT actor,visibility,message,status,created_at FROM support_notes WHERE case_id=? ORDER BY created_at DESC LIMIT 100",
        [id],
      );
    if (id && mod === "notifications" && record?.provider_id)
      related = await tx.rows(
        "SELECT kind,created_at FROM delivery_receipts WHERE provider_id=? ORDER BY created_at DESC",
        [record.provider_id],
      );
    if (id && mod === "passengers")
      related = await tx.rows(
        "SELECT rating,story,moderation,created_at FROM testimonials WHERE passenger_id=? ORDER BY created_at DESC LIMIT 100",
        [id],
      );
    if (id && mod === "reviews" && record)
      record.has_photo = (
        await tx.rows(
          "SELECT CASE WHEN photo_webp IS NULL THEN 0 ELSE 1 END AS present FROM testimonials WHERE id=?",
          [id],
        )
      )[0].present;
    if (id && mod === "staff")
      related = await tx.rows(
        "SELECT action,target,reason,created_at FROM audit_events WHERE actor=? ORDER BY created_at DESC LIMIT 100",
        [id],
      );
    if (id && (mod === "vehicles" || mod === "drivers"))
      related = await tx.rows(
        "SELECT id,document_type,reference,expires_on,file_name,mime,verification,verified_at,replaced_by,created_at FROM resource_documents WHERE " +
          (mod === "drivers" ? "driver_id" : "vehicle_id") +
          "=? ORDER BY created_at DESC",
        [id],
      );
    if (id && mod === "airports") {
      const location = record.name || record.location;
      if (location && placeView !== "areas")
        history = await tx.rows(
          "SELECT id,date,time,pickup,drop_location,status FROM bookings WHERE pickup=? OR drop_location=? ORDER BY date DESC,time DESC LIMIT 50",
          [location, location],
        );
    }
    if (id && mod === "content")
      history = await tx.rows(
        "SELECT version,title,body,seo_title,seo_description,presentation,state,actor,created_at FROM content_versions WHERE page_id=? ORDER BY version DESC LIMIT 50",
        [id],
      );
    if (id && mod === "audit")
      related = await tx.rows(
        "SELECT before_values,after_values FROM audit_changes WHERE event_id=?",
        [id],
      );
    const attachments =
      mod === "support" && id
        ? await tx.rows(
            "SELECT id,document_type,reference,file_name,created_at FROM support_attachments WHERE case_id=? ORDER BY created_at DESC",
            [id],
          )
        : undefined;
    const profilePermissions =
      mod === "staff" && id
        ? Object.fromEntries(
            (
              await tx.rows(
                "SELECT module,permissions FROM role_permissions WHERE role=?",
                [record.role],
              )
            ).map((r) => [r.module, JSON.parse(String(r.permissions))]),
          )
        : undefined;
    const pricing = mod === "pricing" ? await config(tx) : undefined;
    return {
      metrics: metrics.labels.map((label, i) => ({
        label,
        value: Number(count["k" + i]),
      })),
      profilePermissions,
      locations,
      areas,
      activity,
      passengerStats,
      passengerVehicles,
      attachments,
      deliveryConfigured:
        mod === "notifications"
          ? Boolean(
              process.env.RESEND_API_KEY && process.env.AIRLANE_EMAIL_FROM,
            )
          : undefined,
      liveRates: pricing?.prices,
      fareRules: pricing?.rules,
      serviceRoutes: pricing?.routes,
      related,
      maintenance,
      performance,
      timeZone:
        mod === "audit" || mod === "staff"
          ? String(
              (
                await tx.rows("SELECT value FROM settings WHERE id='time_zone'")
              )[0]?.value || "Asia/Kolkata",
            )
          : undefined,
      rows,
      record,
      history,
      choices,
      page,
      pageSize,
      total: Number(count.n),
      defaults:
        mod === "templates"
          ? eventKinds.map((event) => ({ event, ...defaultTemplate(event) }))
          : undefined,
    };
  });
}
async function lockKey(tx: Tx, key: string) {
  if (tx.lock)
    await tx.rows("SELECT pg_advisory_xact_lock(hashtext(?))", [key]);
}
const envelope = z.object({
  action: z.string(),
  id: z.string().max(80).optional(),
  revision: z.coerce.number().int().nonnegative().optional(),
  values: z.record(z.string(), z.unknown()).default({}),
  reason: z.string().trim().max(500).default(""),
});
export async function mutate(mod: Module, actor: Actor, body: unknown) {
  const { action, id, revision, values, reason } = envelope.parse(body);
  requireValue(
    can(actor, mod, requiredPermission(action, id)),
    "Your role cannot perform this action.",
    403,
  );
  if (mod === "dispatch") return changeDispatch(actor, body);
  if (mod === "integrations" && action === "check" && id)
    return checkIntegration(id, actor);
  const password =
    mod === "staff" && values.password
      ? await hashPassword(z.string().min(16).max(256).parse(values.password))
      : null;
  return transaction(async (tx) => {
    const target =
      (mod === "templates" && action === "draft" ? undefined : id) ||
      crypto.randomUUID();
    if (mod === "staff" && action === "invite")
      return invite(tx, actor, values);
    const before = id ? await auditSnapshot(tx, mod, id, action) : null;
    if (mod === "staff" && action === "permissions") {
      requireValue(
        actor.role === "Super Admin",
        "Administrator access required.",
        403,
      );
      const v = z
        .object({
          role: z.enum(roles),
          module: z.string(),
          permissions: z.array(z.enum(actions)).max(6),
          previous: z.string().nullable(),
        })
        .parse(values);
      requireValue(
        v.role !== "Super Admin" &&
          modules.some(([slug]) => slug === v.module && slug !== "staff"),
        "This access is reserved for administrators.",
      );
      requireValue(
        !v.permissions.length || v.permissions.includes("view"),
        "View access is required for other actions.",
      );
      await lockKey(tx, "permissions:" + v.role + ":" + v.module);
      const [old] = await tx.rows(
        "SELECT permissions FROM role_permissions WHERE role=? AND module=?",
        [v.role, v.module],
      );
      requireValue(
        (old?.permissions ?? null) === v.previous,
        "Permissions changed. Refresh and try again.",
        409,
      );
      await tx.rows(
        "INSERT INTO role_permissions(role,module,permissions) VALUES(?,?,?) ON CONFLICT(role,module) DO UPDATE SET permissions=excluded.permissions",
        [v.role, v.module, JSON.stringify(v.permissions)],
      );
      const event = await audit(
        tx,
        actor.id,
        "staff.permissions",
        v.role + " / " + v.module,
        v.permissions.join(", ") || "Access revoked",
      );
      const previous = old
        ? JSON.parse(String(old.permissions))
        : actions.filter((a) => can(v.role, v.module as Module, a));
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)", [
        event,
        JSON.stringify(previous),
        JSON.stringify(v.permissions),
      ]);
      return { ok: true };
    } else if (
      await serviceChange(
        tx,
        mod,
        actor,
        action,
        action === "createCase" || (mod === "reviews" && action === "create")
          ? target
          : id,
        revision,
        values,
        reason,
      )
    ) {
      // The shared audit entry below commits with the change.
    } else if (
      (mod in directory && action === "save") ||
      (mod === "airports" &&
        ["saveRoute", "saveLocation", "saveArea"].includes(action))
    ) {
      const key =
          action === "saveArea"
            ? "areas"
            : action === "saveLocation"
              ? "locations"
              : action === "saveRoute"
                ? "routes"
                : (mod as keyof typeof directory),
        table =
          key === "locations"
            ? "directory_locations"
            : key === "areas"
              ? "service_areas"
              : key === "routes"
                ? "service_routes"
                : tables[mod]![0];
      if (key === "routes" && values.location_id) {
        const [place] = await tx.rows(
          "SELECT name,city FROM directory_locations WHERE id=? AND status='Active'",
          [String(values.location_id)],
        );
        requireValue(place, "Choose an active location.");
        values.location = place.name;
        values.city = place.city;
      }
      const entry: Row = directory[key].parse(values);
      if (key === "locations" && entry.area_id)
        requireValue(
          (
            await tx.rows(
              "SELECT id FROM service_areas WHERE id=? AND status='Active' AND LOWER(city)=LOWER(?)",
              [entry.area_id, entry.city],
            )
          ).length,
          "Choose an active service area in this city.",
        );
      if (key === "routes")
        requireValue(
          (
            await tx.rows("SELECT id FROM airports WHERE id=?", [
              entry.airport_id,
            ])
          ).length,
          "Choose an existing airport terminal.",
        );
      if (mod === "staff") {
        requireValue(
          target !== actor.id,
          "Ask another administrator to change your own access.",
          409,
        );
        requireValue(id || password, "Set an initial staff password.");
        if (password) entry.password_hash = password;
      }
      if (mod === "support") {
        requireValue(id, "Select a support case.");
        if (entry.status === "Resolved")
          requireValue(entry.resolution, "Add a resolution.");
        if (entry.owner)
          requireValue(
            (
              await tx.rows(
                "SELECT id FROM staff_profiles WHERE id=? AND status='Active' AND role IN ('Support','Operations','Booking','Super Admin')",
                [entry.owner],
              )
            ).length,
            "Choose an active case owner.",
          );
        if (entry.booking_id)
          requireValue(
            (
              await tx.rows("SELECT id FROM bookings WHERE id=?", [
                entry.booking_id,
              ])
            ).length,
            "Booking reference not found.",
          );
      }
      const [old] = id
        ? await tx.rows("SELECT * FROM " + table + " WHERE id=?" + tx.lock, [
            id,
          ])
        : [];
      if (mod === "passengers") {
        if (old?.auth_subject)
          requireValue(
            entry.phone === old.phone,
            "The passenger must verify a new sign-in number.",
            409,
          );
        if (!old) entry.created_at = now();
        if (entry.email) {
          await lockKey(tx, "passenger-email:" + entry.email);
          requireValue(
            !(
              await tx.rows(
                "SELECT id FROM passengers WHERE LOWER(email)=? AND id<>?",
                [entry.email, target],
              )
            ).length,
            "This email already belongs to a passenger.",
            409,
          );
        }
      }
      if (!id && ["staff", "vehicles", "drivers"].includes(mod))
        entry.joined_at = now();
      if (
        old &&
        old.status !== entry.status &&
        ["Inactive", "Maintenance"].includes(String(entry.status))
      )
        requireValue(
          can(actor, mod, "delete"),
          "Your role cannot deactivate this record.",
          403,
        );
      if (entry.licence_issue)
        requireValue(
          String(entry.licence_issue) <= String(entry.licence_expiry),
          "Licence issue date must precede expiry.",
        );
      if (entry.vehicle_id && entry.vehicle_id !== old?.vehicle_id) {
        const [vehicle] = await tx.rows(
          "SELECT id FROM vehicles WHERE id=? AND status='Active'" + tx.lock,
          [entry.vehicle_id],
        );
        requireValue(vehicle, "Choose an active vehicle.");
      }
      if (id) {
        requireValue(
          old && old.revision === revision,
          "This record changed. Refresh and try again.",
          409,
        );
        if (mod === "support" && actor.role === "Support") {
          requireValue(
            !old.owner || old.owner === actor.id,
            "This case belongs to another staff member.",
            403,
          );
          requireValue(
            !entry.owner || entry.owner === actor.id,
            "You can claim this case for yourself.",
            403,
          );
          if (entry.booking_id && entry.booking_id !== old.booking_id) {
            const [booking] = await tx.rows(
              "SELECT phone,email FROM bookings WHERE id=?",
              [entry.booking_id],
            );
            const digits = (value: unknown) =>
              String(value || "")
                .replace(/\D/g, "")
                .slice(-10);
            requireValue(
              booking &&
                ((digits(old.phone).length === 10 &&
                  digits(booking.phone) === digits(old.phone)) ||
                  (old.email &&
                    String(old.email).toLowerCase() ===
                      String(booking.email).toLowerCase())),
              "Ask an operations staff member to verify the booking link.",
              403,
            );
          }
        }
        if (mod === "support")
          await tx.rows(
            "INSERT INTO support_notes(id,case_id,actor,message,status,created_at) VALUES(?,?,?,?,?,?)",
            [
              crypto.randomUUID(),
              id,
              actor.id,
              entry.resolution || "Case updated",
              entry.status,
              now(),
            ],
          );
        if (mod === "drivers" || mod === "vehicles") {
          const [reserved] = await tx.rows(
            "SELECT id FROM booking_assignments WHERE " +
              (mod === "drivers" ? "driver_id" : "vehicle_id") +
              "=? AND released_at IS NULL LIMIT 1",
            [id],
          );
          if (reserved)
            requireValue(
              Object.keys(entry).every(
                (k) => k === "notes" || entry[k] === old[k],
              ),
              "Release or reassign this resource’s bookings before changing its operating details.",
              409,
            );
        }
        const cols = Object.keys(entry);
        await tx.rows(
          "UPDATE " +
            table +
            " SET " +
            cols.map((k) => k + "=?").join(",") +
            ",revision=revision+1 WHERE id=?",
          [...Object.values(entry), id],
        );
      } else {
        const cols = ["id", ...Object.keys(entry)];
        await tx.rows(
          "INSERT INTO " +
            table +
            "(" +
            cols.join(",") +
            ") VALUES(" +
            cols.map(() => "?").join(",") +
            ")",
          [target, ...Object.values(entry)],
        );
      }
    } else if (mod === "pricing" && action === "propose") {
      requireValue(
        actor.id !== "bootstrap",
        "Sign in with a named staff account to propose a fare.",
        403,
      );
      const v = z
        .object({
          category: z.enum(vehicleTypes),
          fare: z.coerce.number().int().min(0).max(1000000),
        })
        .parse(values);
      const amount = z.coerce.number().int().min(0).max(1000000);
      const rule = z
        .object({
          starts_on: z.union([z.iso.date(), z.literal("")]).default(""),
          ends_on: z.union([z.iso.date(), z.literal("")]).default(""),
          included_km: amount.default(0),
          extra_km: amount.default(0),
          extra_stop: amount.default(0),
          minimum: amount.default(0),
          airport_charge: amount.default(0),
          night_charge: amount.default(0),
          waiting_charge: amount.default(0),
          discount: amount.default(0),
        })
        .parse(values);
      requireValue(
        Boolean(rule.starts_on) === Boolean(rule.ends_on) &&
          rule.ends_on >= rule.starts_on,
        "Set both dates for a scheduled fare.",
      );
      let promotion: FareRules["promotion"];
      if (String(values.coupon_code || "").trim()) {
        promotion = z
          .object({
            name: short,
            code: z
              .string()
              .trim()
              .toUpperCase()
              .regex(/^[A-Z0-9_-]{2,32}$/),
            type: z.enum(["Fixed", "Percentage"]),
            value: z.coerce.number().int().positive().max(1000000),
            maximum: optionalNumber(1, 1000000),
            starts: z.iso.date(),
            ends: z.iso.date(),
            limit: optionalNumber(1, 1000000),
          })
          .parse({
            name: values.promo_name,
            code: values.coupon_code,
            type: values.discount_type,
            value: values.promo_value,
            maximum: values.maximum_discount,
            starts: values.starts,
            ends: values.ends,
            limit: values.usage_limit,
          });
        requireValue(
          promotion.ends >= promotion.starts &&
            (promotion.type !== "Percentage" || promotion.value <= 100),
          "Check promotion dates and discount amount.",
        );
      }
      const routeFares: Record<string, number> = {};
      for (const [key, value] of Object.entries(values)) {
        if (!key.startsWith("route:") || value === "") continue;
        const route = key.slice(6);
        requireValue(
          (await tx.rows("SELECT id FROM service_routes WHERE id=?", [route]))
            .length,
          "Unknown route.",
        );
        routeFares[route] = amount.parse(value);
      }
      await tx.rows(
        "INSERT INTO rates(id,category,fare,status,proposed_by,approved_by,created_at,rules) VALUES(?,?,?,'Proposed',?,NULL,?,?)",
        [
          target,
          v.category,
          v.fare,
          actor.id,
          now(),
          JSON.stringify({ ...rule, promotion, route_fares: routeFares }),
        ],
      );
    } else if (mod === "pricing" && action === "approve") {
      requireValue(actor.id !== "bootstrap", "Use a named approver.", 403);
      await lockKey(tx, "pricing");
      const [r] = await tx.rows("SELECT * FROM rates WHERE id=?" + tx.lock, [
        target,
      ]);
      requireValue(
        r?.status === "Proposed" && r.proposed_by !== actor.id,
        "A different named approver must approve an outstanding proposal.",
        409,
      );
      const candidate: FareRules = JSON.parse(String(r.rules));
      if (candidate.starts_on && candidate.ends_on) {
        const windows = await tx.rows(
          "SELECT rules FROM rates WHERE category=? AND status='Scheduled'",
          [r.category],
        );
        requireValue(
          !windows.some((other) => {
            const w = JSON.parse(String(other.rules));
            return (
              w.starts_on <= candidate.ends_on! &&
              w.ends_on >= candidate.starts_on!
            );
          }),
          "An approved fare already covers part of this date range.",
          409,
        );
      } else {
        await tx.rows(
          "UPDATE rates SET status='Superseded' WHERE category=? AND status='Active'",
          [r.category],
        );
      }
      await tx.rows("UPDATE rates SET status=?,approved_by=? WHERE id=?", [
        candidate.starts_on ? "Scheduled" : "Active",
        actor.id,
        target,
      ]);
    } else if (
      mod === "templates" &&
      ["draft", "preview", "test"].includes(action)
    ) {
      const v = z
        .object({
          event: z.enum(eventKinds),
          subject: z.string().min(1).max(180),
          body: z.string().min(1).max(4500),
        })
        .parse(values);
      const rendered = preview(v.subject, v.body);
      if (action === "preview")
        return {
          ...rendered,
          html: emailHtml(rendered.subject, rendered.body),
        };
      if (action === "test") {
        const recipient = z.email().parse(values.recipient).toLowerCase();
        requireValue(
          process.env.AIRLANE_TEST_RECIPIENTS?.toLowerCase()
            .split(",")
            .map((s) => s.trim())
            .includes(recipient),
          "Test recipient is not on the configured allowlist.",
          403,
        );
        await enqueue(
          tx,
          v.event,
          crypto.randomUUID(),
          {},
          { template: { ...v, version: 0 }, testRecipient: recipient },
        );
      } else {
        await lockKey(tx, "templates-" + v.event);
        const [r] = await tx.rows(
          "SELECT COALESCE(MAX(version),0)+1 AS next FROM notification_templates WHERE event=?",
          [v.event],
        );
        await tx.rows(
          "INSERT INTO notification_templates VALUES(?,?,?,?,?,0,?,?)",
          [target, v.event, r.next, v.subject, v.body, actor.id, now()],
        );
      }
    } else if (
      mod === "templates" &&
      (action === "activate" || action === "deactivate")
    ) {
      await lockKey(tx, "template-publish");
      const [t] = await tx.rows(
        "SELECT event FROM notification_templates WHERE id=?",
        [target],
      );
      requireValue(t, "Template not found.", 404);
      if (action === "deactivate") {
        const removed = await tx.rows(
          "UPDATE notification_templates SET active=0 WHERE id=? AND active=1 RETURNING id",
          [target],
        );
        requireValue(removed.length, "This version is already inactive.", 409);
      } else {
        if (t.event !== "custom")
          await tx.rows(
            "UPDATE notification_templates SET active=0 WHERE event=? AND active=1",
            [t.event],
          );
        await tx.rows("UPDATE notification_templates SET active=1 WHERE id=?", [
          id!,
        ]);
      }
    } else if (mod === "templates" && action === "sendCustom") {
      const [template] = await tx.rows(
        "SELECT * FROM notification_templates WHERE id=? AND event='custom' AND active=1" +
          tx.lock,
        [target],
      );
      requireValue(
        template,
        "Publish the custom template before sending.",
        409,
      );
      const [booking] = await tx.rows("SELECT * FROM bookings WHERE id=?", [
        short.parse(values.booking_id),
      ]);
      requireValue(booking?.email, "Choose a booking with a passenger email.");
      await enqueue(
        tx,
        "custom",
        "custom:" + target + ":" + booking.id,
        booking,
        {
          template: {
            subject: String(template.subject),
            body: String(template.body),
            version: Number(template.version),
          },
        },
      );
    } else if (mod === "notifications" && action === "retry") {
      const result = await tx.rows(
        "UPDATE notification_outbox SET available_at=?,status='Queued' WHERE id=? AND status IN ('Queued','Failed') RETURNING id",
        [now(), target],
      );
      requireValue(
        result.length,
        "Only queued or failed email can be retried.",
        409,
      );
    } else if (mod === "settings" && action === "save") {
      const checks = {
        company: short,
        tax_percent: z.coerce.number().min(0).max(100),
        currency: z.literal("INR"),
        time_zone: z
          .string()
          .max(70)
          .refine((v) => {
            try {
              new Intl.DateTimeFormat("en", { timeZone: v });
              return true;
            } catch {
              return false;
            }
          }, "Enter an IANA time zone."),
        business_address: notes,
        company_description: notes,
        company_website: z.union([
          z.url({ protocol: /^https$/ }),
          z.literal(""),
        ]),
        page_size: z.coerce.number().int().min(5).max(100),
        dashboard_days: z.coerce.number().int().min(1).max(90),
        cutoff_minutes: z.coerce.number().int().min(0).max(10080),
        reservation_minutes: z.coerce.number().int().min(15).max(1440),
        supportPhone: phone,
        supportEmail: z.email(),
        email_reply_to: z.union([z.email(), z.literal("")]),
        whatsapp: z.string().regex(/^[1-9]\d{7,14}$/),
      };
      requireValue(Object.hasOwn(checks, target), "Unknown setting.");
      const value = String(
        checks[target as keyof typeof checks].parse(values.value),
      );
      const saved =
        revision === 0
          ? await tx.rows(
              "INSERT INTO settings(id,value) VALUES(?,?) ON CONFLICT(id) DO NOTHING RETURNING id",
              [target, value],
            )
          : await tx.rows(
              "UPDATE settings SET value=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id",
              [value, target, revision ?? -1],
            );
      requireValue(
        saved.length,
        "Setting changed. Refresh before editing.",
        409,
      );
    } else throw new Problem(400, "Unsupported action.");
    const after = await auditSnapshot(tx, mod, target, action);
    const event = await audit(tx, actor.id, mod + "." + action, target, reason);
    if (before || after)
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)", [
        event,
        JSON.stringify(before),
        JSON.stringify(after),
      ]);
    return { id: target };
  });
}
