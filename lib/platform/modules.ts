export const roles = [
  "Super Admin",
  "Operations",
  "Booking",
  "Fleet",
  "Support",
  "Finance",
] as const;
export type Role = (typeof roles)[number];
export const modules = [
  [
    "dashboard",
    "Dashboard",
    "Overview",
    "Review the service day and upcoming rides.",
  ],
  [
    "bookings",
    "Bookings",
    "Operations",
    "Find bookings and inspect their itinerary.",
  ],
  [
    "dispatch",
    "Dispatch",
    "Operations",
    "Coordinate drivers and vehicles for each transfer.",
  ],
  [
    "passengers",
    "Passengers",
    "People",
    "Manage passenger accounts, activity and feedback.",
  ],
  [
    "drivers",
    "Drivers",
    "People",
    "Manage licences, shifts, documents and trips.",
  ],
  [
    "staff",
    "Staff & Permissions",
    "People",
    "Manage staff accounts and access.",
  ],
  [
    "vehicles",
    "Vehicles",
    "Fleet",
    "Manage registrations, documents and availability.",
  ],
  [
    "airports",
    "Routes & Locations",
    "Configuration",
    "Manage terminals, city stops and airport routes.",
  ],
  [
    "pricing",
    "Pricing & Fare Management",
    "Configuration",
    "Review and approve booking estimates.",
  ],
  [
    "notifications",
    "Notifications",
    "Communication",
    "Inspect delivery history and retry eligible messages.",
  ],
  [
    "templates",
    "Email Templates",
    "Communication",
    "Preview, test and publish passenger messages.",
  ],
  [
    "support",
    "Support & Enquiries",
    "Customer Experience",
    "Resolve enquiries and record follow-up.",
  ],
  [
    "reviews",
    "Reviews & Testimonials",
    "Customer Experience",
    "Review passenger feedback and manage homepage publication.",
  ],
  [
    "reports",
    "Reports & Analytics",
    "Insights",
    "Explore and export operational reports.",
  ],
  [
    "content",
    "Content Management",
    "Administration",
    "Manage passenger website copy and search previews.",
  ],
  [
    "audit",
    "Audit Logs",
    "Administration",
    "Inspect changes by actor, target and time.",
  ],
  [
    "settings",
    "System Settings",
    "Administration",
    "Manage company and booking preferences.",
  ],
  [
    "integrations",
    "Integrations",
    "Administration",
    "Inspect service configuration and delivery evidence.",
  ],
] as const;
export type Module = (typeof modules)[number][0];
const grants: Record<Exclude<Role, "Super Admin">, Module[]> = {
  Operations: [
    "dashboard",
    "bookings",
    "dispatch",
    "drivers",
    "vehicles",
    "passengers",
    "notifications",
    "templates",
    "support",
    "reviews",
    "reports",
    "airports",
  ],
  Booking: ["dashboard", "bookings", "dispatch", "passengers", "support"],
  Fleet: ["drivers", "vehicles"],
  Support: ["support"],
  Finance: ["pricing", "reports"],
};
export const actions = [
  "view",
  "create",
  "edit",
  "delete",
  "export",
  "approve",
] as const;
export type Permission = (typeof actions)[number];
export type Actor = {
  id: string;
  name: string;
  role: Role;
  permissions?: Partial<Record<Module, Permission[]>>;
};
export function can(
  subject: Role | Actor,
  module: Module,
  action: Permission = "view",
): boolean {
  const role = typeof subject === "string" ? subject : subject.role;
  if (role === "Super Admin") return true;
  if (module === "staff") return false;
  const configured =
    typeof subject === "object" ? subject.permissions?.[module] : undefined;
  return configured
    ? configured.includes("view") && configured.includes(action)
    : Boolean(grants[role]?.includes(module));
}
export function requiredPermission(action: string, id?: unknown): Permission {
  if (["preview"].includes(action)) return "view";
  if (["approve", "activate", "publish", "verify", "reject"].includes(action))
    return "approve";
  if (
    ["block", "deactivate", "unpublish", "cancel", "release"].includes(action)
  )
    return "delete";
  if (
    [
      "createCase",
      "create",
      "invite",
      "propose",
      "draft",
      "logService",
      "sendCustom",
      "note",
      "reply",
    ].includes(action) ||
    (!id && ["save", "saveRoute", "saveLocation", "saveArea"].includes(action))
  )
    return "create";
  return "edit";
}
export const eventKinds = [
  "confirmation",
  "assignment",
  "reassignment",
  "release",
  "cancellation",
  "update",
  "welcome",
  "reminder",
  "support_response",
  "custom",
] as const;
