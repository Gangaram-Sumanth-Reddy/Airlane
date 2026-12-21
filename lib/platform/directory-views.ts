import { vehicleTypes } from "../booking-schema";
import { eventKinds, roles } from "./modules";

export type Filter = {
  key: string;
  label: string;
  options?: readonly string[];
  type?: "date" | "number" | "text";
};
const status = (options: string[]): Filter => ({
  key: "status",
  label: "Status",
  options,
});
const dates: Filter[] = [
  { key: "from", label: "From", type: "date" },
  { key: "to", label: "Through", type: "date" },
];
const vehicles: Filter = {
  key: "vehicle",
  label: "Vehicle category",
  options: vehicleTypes,
};
export const filters: Record<string, Filter[]> = {
  passengers: [
    status(["Active", "Blocked"]),
    {
      key: "booked",
      label: "Booking activity",
      options: ["Has bookings", "No bookings"],
    },
    { key: "minTrips", label: "Minimum bookings", type: "number" },
    { key: "from", label: "Registered from", type: "date" },
    { key: "to", label: "Registered through", type: "date" },
    { key: "activeSince", label: "Activity since", type: "date" },
  ],
  vehicles: [
    {
      key: "insurance",
      label: "Insurance expiry",
      options: ["Expired", "Next 30 days"],
    },
    {
      key: "permit",
      label: "Permit expiry",
      options: ["Expired", "Next 30 days"],
    },
    status(["Active", "Maintenance", "Inactive"]),
    vehicles,
    {
      key: "availability",
      label: "Assignments",
      options: ["Reserved", "Unreserved"],
    },
  ],
  drivers: [
    { key: "licence_class", label: "Licence category" },
    { key: "from", label: "Registered from", type: "date" },
    { key: "to", label: "Registered through", type: "date" },
    {
      key: "document_status",
      label: "Verification",
      options: ["No documents", "Pending", "Verified", "Rejected"],
    },
    status(["Active", "Off duty", "Inactive"]),
    {
      key: "availability",
      label: "Assignments",
      options: ["Reserved", "Unreserved"],
    },
    {
      key: "expiry",
      label: "Licence expiry",
      options: ["Expired", "Next 30 days"],
    },
  ],
  staff: [
    status(["Active", "Inactive"]),
    { key: "role", label: "Role", options: roles },
    {
      key: "invitation_status",
      label: "Invitation",
      options: [
        "Pending",
        "Expired",
        "Accepted",
        "Superseded",
        "Direct account",
      ],
    },
    { key: "department", label: "Department" },
  ],
  airports: [
    status(["Active", "Inactive"]),
    { key: "area", label: "Service area" },
  ],
  areas: [status(["Active", "Inactive"]), { key: "city", label: "City" }],
  locations: [
    status(["Active", "Inactive"]),
    { key: "city", label: "City" },
    {
      key: "kind",
      label: "Location type",
      options: [
        "Airport",
        "Hotel",
        "Railway Station",
        "Bus Station",
        "City Area",
        "Business District",
        "Other",
      ],
    },
  ],
  routes: [status(["Active", "Inactive"]), { key: "city", label: "City" }],
  pricing: [
    status(["Proposed", "Active", "Scheduled", "Superseded"]),
    vehicles,
    ...dates,
  ],
  reviews: [
    status(["Pending", "Approved", "Rejected"]),
    { key: "rating", label: "Stars", options: ["1", "2", "3", "4", "5"] },
    ...dates,
  ],
  templates: [
    { key: "event", label: "Event", options: eventKinds },
    {
      key: "publication",
      label: "Publication",
      options: ["Published", "Draft"],
    },
  ],
  notifications: [
    { key: "kind", label: "Event type" },
    { key: "template_version", label: "Template version", type: "number" },
    { key: "passenger_name", label: "Passenger" },
    { key: "channel", label: "Channel", options: ["Email", "WhatsApp"] },
    status([
      "Queued",
      "Sending",
      "Accepted",
      "Delivered",
      "Bounced",
      "Failed",
      "Failed delivery",
      "Skipped",
      "No recipient",
      "Complaint",
      "Review required",
      "Opened",
    ]),
    { key: "booking", label: "Booking ID" },
    ...dates,
  ],
  support: [
    status(["Open", "In progress", "Resolved"]),
    {
      key: "priority",
      label: "Priority",
      options: ["Low", "Normal", "High", "Urgent"],
    },
    { key: "owner", label: "Case owner ID" },
    { key: "topic", label: "Category" },
    ...dates,
  ],
  audit: [
    { key: "module", label: "Module" },
    { key: "severity", label: "Severity", options: ["Important", "Routine"] },
    { key: "actor", label: "Staff / account" },
    { key: "action", label: "Action" },
    { key: "target", label: "Record / booking ID" },
    ...dates,
  ],
  content: [
    {
      key: "publication",
      label: "Publication",
      options: ["Published", "Draft"],
    },
  ],
  reports: [
    status(["Confirmed", "Assigned", "In progress", "Completed", "Cancelled"]),
    vehicles,
    {
      key: "trip",
      label: "Trip type",
      options: ["Airport Pickup", "Airport Drop"],
    },
    { key: "driver", label: "Driver name or ID" },
    { key: "route", label: "Pickup or drop-off" },
    ...dates,
  ],
};
export const pageTitles: Record<string, string> = {
  passengers: "Passenger Management",
  drivers: "Driver Management",
  vehicles: "Vehicle & Fleet Management",
  templates: "Email Template Management",
  notifications: "Notifications & Communications",
};
export const listTitles: Record<string, string> = {
  passengers: "Passenger directory",
  drivers: "Driver directory",
  staff: "Staff accounts",
  vehicles: "Fleet directory",
  airports: "Airport terminals",
  areas: "Service areas",
  locations: "Reusable locations",
  routes: "City routes",
  reviews: "Passenger reviews",
  notifications: "Communication history",
  support: "Support cases",
  templates: "Template versions",
  content: "Website content",
  audit: "Activity log",
};
