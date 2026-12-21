import { filters } from "./directory-views";
import { requireValue, type Cell } from "./db";
import { z } from "zod";

const available = (owner: string) =>
  "CASE WHEN EXISTS (SELECT 1 FROM booking_assignments a WHERE a." +
  owner +
  "_id=t.id AND a.released_at IS NULL) THEN 'Reserved' ELSE 'Unreserved' END AS availability";
const documentState = (foreignKey: string) =>
  "CASE WHEN EXISTS(SELECT 1 FROM resource_documents d WHERE d." +
  foreignKey +
  "=t.id AND d.replaced_by IS NULL AND d.verification='Rejected') THEN 'Rejected' WHEN EXISTS(SELECT 1 FROM resource_documents d WHERE d." +
  foreignKey +
  "=t.id AND d.replaced_by IS NULL AND d.verification='Pending') THEN 'Pending' WHEN EXISTS(SELECT 1 FROM resource_documents d WHERE d." +
  foreignKey +
  "=t.id AND d.replaced_by IS NULL) THEN 'Verified' ELSE 'No documents' END AS document_status";
const eventModule =
  "CASE WHEN action IN ('assignment','reassignment','release','completion','cancellation','trip.started') THEN 'dispatch' WHEN action LIKE 'booking.%' THEN 'bookings' WHEN action LIKE 'passenger.%' THEN 'passengers' WHEN action LIKE 'document.%' THEN 'documents' " +
  [
    "staff",
    "pricing",
    "content",
    "settings",
    "passengers",
    "drivers",
    "vehicles",
    "airports",
    "reviews",
    "notifications",
    "support",
    "reports",
    "integrations",
    "dispatch",
    "audit",
    "templates",
  ]
    .map((k) => "WHEN action LIKE '" + k + ".%' THEN '" + k + "'")
    .join(" ") +
  " ELSE 'system' END";
export const directorySources: Record<string, string> = {
  audit:
    "(SELECT e.*,s.name AS staff_name," +
    eventModule +
    " AS module,CASE WHEN action IN ('cancellation','staff.permissions','passengers.block','content.unpublish','pricing.approve') THEN 'Important' ELSE 'Routine' END AS severity FROM audit_events e LEFT JOIN staff_profiles s ON s.id=e.actor) directory",
  passengers:
    "(SELECT p.*, COALESCE(b.booking_count,0) AS booking_count,COALESCE(b.completed_trips,0) AS completed_trips,b.last_trip,activity.last_activity FROM passengers p LEFT JOIN (SELECT passenger_id,COUNT(*) AS booking_count,COUNT(CASE WHEN status='Completed' THEN 1 END) AS completed_trips,MAX(date) AS last_trip FROM bookings GROUP BY passenger_id) b ON b.passenger_id=p.id LEFT JOIN (SELECT owner,MAX(stamp) AS last_activity FROM (SELECT id AS owner,created_at AS stamp FROM passengers UNION ALL SELECT passenger_id,CAST(created_at AS TEXT) FROM bookings UNION ALL SELECT b.passenger_id,e.created_at FROM booking_events e JOIN bookings b ON b.id=e.booking_id UNION ALL SELECT target,created_at FROM audit_events WHERE action LIKE 'passenger.%' OR action LIKE 'passengers.%') events GROUP BY owner) activity ON activity.owner=p.id) directory",
  drivers:
    "(SELECT t.*," +
    available("driver") +
    "," +
    documentState("driver_id") +
    ",(SELECT registration FROM vehicles WHERE id=t.vehicle_id) AS usual_vehicle,(SELECT COUNT(DISTINCT a.booking_id) FROM booking_assignments a JOIN booking_events e ON e.booking_id=a.booking_id AND e.kind='completion' AND e.created_at=a.released_at WHERE a.driver_id=t.id) AS completed_trips FROM drivers t) directory",
  vehicles:
    "(SELECT t.*," +
    available("vehicle") +
    "," +
    documentState("vehicle_id") +
    ",(SELECT d.name FROM booking_assignments a JOIN drivers d ON d.id=a.driver_id WHERE a.vehicle_id=t.id AND a.released_at IS NULL ORDER BY a.start_at LIMIT 1) AS assigned_driver FROM vehicles t) directory",
  staff:
    "(SELECT t.id,t.name,t.email,t.role,t.department,t.joined_at,t.status,t.revision,CASE WHEN i.staff_id IS NULL THEN 'Direct account' WHEN i.accepted_at IS NOT NULL THEN 'Accepted' WHEN i.revision<>t.revision THEN 'Superseded' WHEN REPLACE(SUBSTR(i.expires_at,1,19),'T',' ')<SUBSTR(CAST(CURRENT_TIMESTAMP AS TEXT),1,19) THEN 'Expired' ELSE 'Pending' END AS invitation_status,(SELECT MAX(created_at) FROM audit_events a WHERE a.actor=t.id) AS last_activity FROM staff_profiles t LEFT JOIN staff_invitations i ON i.staff_id=t.id) directory",
  notifications:
    "(SELECT id, booking_id,kind,recipient,status,template_version,attempts,created_at,last_error,'Email' AS channel,(SELECT name FROM bookings b WHERE b.id=notification_outbox.booking_id) AS passenger_name FROM notification_outbox UNION ALL SELECT w.id,w.booking_id,'Driver assignment','Driver WhatsApp','Opened',NULL,0,w.created_at,NULL,'WhatsApp',(SELECT name FROM bookings b WHERE b.id=w.booking_id) FROM whatsapp_launches w) directory",
};
const metricConditions: Record<string, Record<string, string>> = {
  passengers: {
    "All passengers": "1=1",
    "Active accounts": "status='Active'",
    "New this month": "SUBSTR(CAST(created_at AS TEXT),1,7)=?",
    "Blocked accounts": "status='Blocked'",
  },
  drivers: {
    "Total drivers": "1=1",
    "Available drivers": "status='Active' AND availability='Unreserved'",
    "Assigned drivers": "availability='Reserved'",
    "Inactive drivers": "status='Inactive'",
    "Drivers with expiring documents": "EXISTS (SELECT 1 FROM resource_documents rd WHERE rd.driver_id=directory.id AND rd.replaced_by IS NULL AND rd.expires_on BETWEEN ? AND ?)",
  },
  vehicles: {
    "Fleet size": "1=1",
    "Available vehicles": "status='Active' AND availability='Unreserved'",
    "Assigned vehicles": "availability='Reserved'",
    "In maintenance": "status='Maintenance'",
    "Vehicles with expiring documents": "EXISTS (SELECT 1 FROM resource_documents rd WHERE rd.vehicle_id=directory.id AND rd.replaced_by IS NULL AND rd.expires_on BETWEEN ? AND ?)",
  },
  staff: {
    "Staff accounts": "1=1",
    "Active accounts": "status='Active'",
    "Pending invitations": "invitation_status='Pending'",
    "Inactive accounts": "status='Inactive'",
  },
  airports: { Terminals: "1=1", "Active terminals": "status='Active'" },
  routes: { Routes: "1=1", "Active routes": "status='Active'" },
  pricing: {
    "Fare versions": "1=1",
    "Active fares": "status='Active'",
    "Pending approval": "status='Proposed'",
  },
  notifications: {
    Notifications: "1=1",
    "Delivered emails": "status='Delivered'",
    "Awaiting delivery": "status='Queued'",
    "Failed deliveries": "status IN ('Failed','Failed delivery','Bounced')",
  },
  templates: {
    "Template versions": "1=1",
    Published: "active=1",
    Unpublished: "active=0",
  },
  support: {
    Enquiries: "1=1",
    Open: "status='Open'",
    "In progress": "status='In progress'",
    Resolved: "status='Resolved'",
  },
  reviews: {
    Reviews: "1=1",
    Pending: "moderation='Pending'",
    Approved: "moderation='Approved'",
    Featured: "featured=1 AND moderation='Approved'",
  },
  content: {
    "Content sections": "1=1",
    Published: "published=1",
    Unpublished: "published=0",
  },
  audit: {
    Events: "1=1",
    Today: "SUBSTR(CAST(created_at AS TEXT),1,10)=?",
    "Assignment changes": "action IN ('assignment','reassignment','release')",
  },
};
export function metricQuery(view: string, today: string) {
  const entries = Object.entries(metricConditions[view] || {});
  return {
    labels: entries.map(([k]) => k),
    sql: entries
      .map(([, v], i) => "COUNT(CASE WHEN " + v + " THEN 1 END) AS k" + i)
      .join(","),
    args: entries
      .filter(([, v]) => v.includes("?"))
      .flatMap(([k]) => k.endsWith("with expiring documents")
        ? [today, new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10)]
        : [k === "Today" ? today : today.slice(0, 7)]),
  };
}
export function directoryFilters(
  view: string,
  params: URLSearchParams,
  today: string,
) {
  const conditions: string[] = [],
    args: Cell[] = [];
  for (const f of filters[view] || []) {
    const v = params.get(f.key)?.trim();
    if (!v || f.key === "status") continue;
    requireValue(
      v.length <= 160 && (!f.options || f.options.includes(v)),
      "Choose a valid " + f.label.toLowerCase() + ".",
    );
    let field = f.key,
      value: Cell = v,
      operator = "=";
    if (field === "activeSince") {
      z.iso.date().parse(v);
      operator = ">=";
      field = "SUBSTR(last_activity,1,10)";
    } else if (field === "from" || field === "to") {
      z.iso.date().parse(v);
      operator = field === "from" ? ">=" : "<=";
      field = view === "drivers" ? "SUBSTR(joined_at,1,10)" : "SUBSTR(CAST(created_at AS TEXT),1,10)";
    } else if (field === "minTrips" || field === "booked") {
      operator = field === "minTrips" || v === "Has bookings" ? ">=" : "=";
      value =
        field === "minTrips"
          ? z.coerce.number().int().nonnegative().parse(v)
          : v === "Has bookings"
            ? 1
            : 0;
      field = "booking_count";
    } else if (
      field === "expiry" ||
      field === "insurance" ||
      field === "permit"
    ) {
      const col = field === "expiry" ? "licence_expiry" : field + "_expiry";
      if (v === "Next 30 days") {
        conditions.push(col + ">=?");
        args.push(today);
      }
      operator = v === "Expired" ? "<" : "<=";
      field = col;
      value =
        v === "Expired"
          ? today
          : new Date(Date.parse(today) + 30 * 86400000)
              .toISOString()
              .slice(0, 10);
    } else if (field === "publication") {
      field = view === "templates" ? "active" : "published";
      value = v === "Published" ? 1 : 0;
    } else if (field === "vehicle") field = "category";
    else if (field === "booking") field = "booking_id";
    else if (f.type !== "number" && !f.options) {
      field = "LOWER(" + field + ")";
      value = "%" + v.toLowerCase() + "%";
      operator = " LIKE ";
    }
    conditions.push(field + operator + "?");
    args.push(value);
  }
  if (params.get("from") && params.get("to"))
    requireValue(
      params.get("from")! <= params.get("to")!,
      "Through date must follow the start date.",
    );
  return { conditions, args };
}
