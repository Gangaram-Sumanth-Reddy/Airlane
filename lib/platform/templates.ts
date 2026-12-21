import { requireValue } from "./db";
import type { eventKinds } from "./modules";
export type EventKind = (typeof eventKinds)[number];
const titles: Record<EventKind, string> = {
  support_response:"An update on your Airlane enquiry",
  welcome: "Welcome to Airlane",
  reminder: "Your airport ride is coming up",
  custom: "A message about your Airlane ride",
  confirmation: "Your ride is confirmed",
  assignment: "Meet your driver",
  reassignment: "Your driver has changed",
  release: "Your driver assignment has been released",
  cancellation: "Your ride has been cancelled",
  update: "Your booking has been updated",
};
const variables = [
  "support_reply",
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
] as const;
export const sampleValues = {
  support_reply:"Your support team has replied to your enquiry.",
  passenger_name: "Sample passenger",
  booking_id: "ALN-PREVIEW",
  pickup_location: "Terminal 2",
  drop_location: "Indiranagar",
  travel_date: "2026-12-01",
  travel_time: "09:30",
  driver_name: "Example driver",
  driver_phone: "+91 00000 00000",
  vehicle_number: "SAMPLE",
  vehicle_type: "Sedan",
};
export function defaultTemplate(kind: EventKind) {
  if (kind === "welcome") return {subject:titles.welcome,body:"Hi {{passenger_name}},\n\nYour Airlane profile is ready. Sign in with your mobile number to book a ride and see your upcoming trips.",version:0};
  if(kind==="support_response")return {subject:titles[kind],body:"Hi {{passenger_name}},\n\n{{support_reply}}",version:0};
  const assignment = kind === "assignment" || kind === "reassignment";
  const intro =
    kind === "release"
      ? "We will let you know when your next driver is assigned."
      : kind === "cancellation"
        ? "You can find the cancelled booking in My Bookings."
        : "You can check the latest ride details in My Bookings.";
  return {
    subject: titles[kind] + " · {{booking_id}}",
    body:
      "Hi {{passenger_name}},\n\n" +
      titles[kind] +
      ".\n\n{{pickup_location}} → {{drop_location}}\n{{travel_date}} at {{travel_time}} IST" +
      (assignment
        ? "\n\n{{driver_name}} · {{driver_phone}}\n{{vehicle_type}} · {{vehicle_number}}"
        : "") +
      "\n\n" +
      intro,
    version: 0,
  };
}
function render(pattern: string, values: Record<string, string>) {
  const rendered = pattern.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    requireValue(
      variables.some((v) => v === key),
      "Unknown template variable: " + key,
    );
    return values[key] || "Pending";
  });
  requireValue(
    !/[{}]/.test(pattern.replace(/\{\{\w+\}\}/g, "")),
    "Use double braces around a supported variable.",
  );
  return rendered;
}
export function preview(
  subject: string,
  body: string,
  values: Record<string, string> = sampleValues,
) {
  requireValue(!/[\r\n]/.test(subject), "Use a single line for the subject.");
  return {
    subject: render(subject, values).replace(/[\r\n]+/g, " "),
    body: render(body, values),
  };
}
function html(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
export function emailHtml(subject: string, body: string) {
  return (
    '<!doctype html><html><body style="background:#f5f4f9;padding:24px 8px;font:16px/1.6 Arial;color:#211944"><main style="max-width:540px;margin:auto;background:white;border-radius:16px;overflow:hidden"><header style="background:#221850;color:white;border-top:4px solid #ff6718;padding:20px 28px;font-weight:bold;font-size:24px">Airlane</header><section style="padding:24px 28px"><h1 style="font-size:21px">' +
    html(subject) +
    "</h1>" +
    html(body)
      .split(/\n\s*\n/)
      .map((p) => "<p>" + p.replaceAll("\n", "<br>") + "</p>")
      .join("") +
    "</section></main></body></html>"
  );
}
