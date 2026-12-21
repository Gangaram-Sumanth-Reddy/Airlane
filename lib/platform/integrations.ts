import type { Tx } from "./db";

export async function integrationStatus(tx: Tx) {
  const [mail] = await tx.rows(
    "SELECT MAX(created_at) AS latest FROM delivery_receipts",
  );
  const [auth] = await tx.rows(
    "SELECT COUNT(*) AS n FROM passenger_sessions WHERE expires_at>?",
    [new Date().toISOString()],
  );
  const [delivery] = await tx.rows(
    "SELECT COUNT(CASE WHEN status IN ('Failed','Bounced','Failed delivery') THEN 1 END) AS failures,MAX(CASE WHEN status IN ('Accepted','Delivered') THEN first_attempt END) AS last_send FROM notification_outbox",
  );
  const [wa] = await tx.rows("SELECT value FROM settings WHERE id='whatsapp'");
  const [opened] = await tx.rows(
    "SELECT MAX(created_at) AS latest FROM whatsapp_launches",
  );
  const [worker] = await tx.rows(
    "SELECT value FROM settings WHERE id='last_worker_run'",
  );
  const configured = (...keys: string[]) =>
    keys.every((k) => Boolean(process.env[k]));
  return [
    {
      group: "database",
      external: false,
      service: "Operational database",
      status: "Connected",
      detail: process.env.AIRLANE_DATABASE_URL ? "PostgreSQL" : "Local SQLite",
    },
    {
      group: "database",
      external: true,
      service: "Supabase Phone Auth",
      status:
        process.env.SUPABASE_URL &&
        (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)
          ? "Configured"
          : "Setup required",
      detail: auth.n + " active passenger sessions",
    },
    {
      group: "email",
      external: true,
      service: "Resend",
      status: configured("RESEND_API_KEY", "AIRLANE_EMAIL_FROM")
        ? "Configured"
        : "Setup required",
      last_send: delivery.last_send,
      failures: delivery.failures,
      detail: mail.latest
        ? "Latest receipt · " + mail.latest
        : "No delivery receipt recorded",
    },
    {
      group: "email",
      external: true,
      service: "Resend webhooks",
      status: configured("RESEND_WEBHOOK_SECRET")
        ? "Configured"
        : "Setup required",
      detail: "/api/resend/events",
    },
    {
      group: "email",
      external: false,
      service: "Notification worker",
      status: configured("CRON_SECRET") ? "Configured" : "Setup required",
      detail: worker
        ? "Last completed run · " + worker.value
        : "No worker run recorded",
    },
    {
      group: "whatsapp",
      external: true,
      service: "WhatsApp Click-to-Chat",
      status: "Available",
      business_number: wa?.value || null,
      last_launch: opened.latest,
      detail: "Staff open a prefilled assignment and press Send in WhatsApp.",
    },
    {
      group: "maps",
      external: true,
      service: "Google Maps",
      status: "Available",
      detail:
        "Driving directions open in Google Maps. Route estimates are entered by staff.",
    },
  ];
}
