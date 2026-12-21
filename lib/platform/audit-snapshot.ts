import type { Tx } from "./db";
import type { Module } from "./modules";

// Only operational fields belong in the change log. Credentials, file contents,
// passenger contact information and private correspondence stay in their stores.
const sources: Partial<Record<Module, [string, string]>> = {
  drivers: [
    "drivers",
    "status,licence_expiry,shift_start,shift_end,vehicle_id,revision",
  ],
  vehicles: [
    "vehicles",
    "category,model,status,insurance_expiry,permit_expiry,revision",
  ],
  airports: ["airports", "name,area,status,revision"],
  passengers: ["passengers", "status,revision"],
  staff: ["staff_profiles", "role,status,department,revision"],
  support: ["support_cases", "priority,owner,status,booking_id,revision"],
  reviews: [
    "testimonials",
    "moderation,featured,display_order,revision,CASE WHEN photo_webp IS NULL THEN 0 ELSE 1 END AS has_photo",
  ],
  pricing: ["rates", "category,fare,status,rules"],
  content: ["site_content", "published,title,revision"],
  templates: ["notification_templates", "event,version,active"],
  notifications: ["notification_outbox", "kind,status,attempts"],
  settings: ["settings", "revision"],
};
export async function auditSnapshot(
  tx: Tx,
  mod: Module,
  id: string,
  action: string,
) {
  const spec =
    action === "saveArea"
      ? ["service_areas", "name,city,status,revision"]
      : action === "saveLocation"
        ? ["directory_locations", "name,city,kind,status,revision"]
        : action === "saveRoute"
          ? [
              "service_routes",
              "city,location,distance_km,travel_minutes,status,revision",
            ]
          : sources[mod];
  if (!spec) return null;
  return (
    (
      await tx.rows("SELECT " + spec[1] + " FROM " + spec[0] + " WHERE id=?", [
        id,
      ])
    )[0] || null
  );
}
