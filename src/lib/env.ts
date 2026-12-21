import path from "node:path";

export type ServerEnv = {
  siteUrl: string;
  dataFile: string;
  webhookUrl: string;
  webhookSecret: string;
  appsScriptUrl: string;
  bookingSharedSecret: string;
};

export function getServerEnv(): ServerEnv {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const configuredFile = process.env.BOOKING_DATA_FILE;
  const dataFile = configuredFile
    ? path.resolve(/*turbopackIgnore: true*/ configuredFile)
    : path.join(process.cwd(), "data", "bookings.json");
  const webhookUrl = process.env.OPS_WEBHOOK_URL?.trim() ?? "";
  const webhookSecret = process.env.OPS_WEBHOOK_SECRET?.trim() ?? "";
  const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() ?? "";
  const bookingSharedSecret = process.env.AIRLANE_BOOKING_SHARED_SECRET?.trim() ?? "";

  if ((webhookUrl && !webhookSecret) || (!webhookUrl && webhookSecret)) {
    throw new Error("OPS_WEBHOOK_URL and OPS_WEBHOOK_SECRET must both be set, or both left empty.");
  }

  return { siteUrl, dataFile, webhookUrl, webhookSecret, appsScriptUrl, bookingSharedSecret };
}
