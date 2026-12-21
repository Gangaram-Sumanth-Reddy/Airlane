import type { Booking } from "@/lib/booking-schema";
import { recordNotification } from "@/lib/booking-store";

type Channel = "email" | "whatsapp" | "admin_email" | "driver_whatsapp";
type Delivery = { channel: Channel; status: "sent" | "not_configured" | "failed"; attempts: number; error?: string };

function details(b: Booking) {
  return [
    `Order ID: ${b.id}`, `Trip: ${b.tripType}`, `Airport: ${b.airport}`, `Pickup: ${b.pickup}`,
    `Drop: ${b.drop}`, `Date & time: ${b.date} ${b.time}`, ...(b.flight ? [`Flight: ${b.flight}`] : []),
    `Vehicle: ${b.vehicle}`, `Estimated fare: ₹${b.fare.toLocaleString("en-IN")}`,
  ];
}

async function withRetry(action: () => Promise<void>, channel: Channel, bookingId: string): Promise<Delivery> {
  let error = "Notification delivery failed.";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await action();
      await recordNotification(bookingId, channel, "sent", attempt);
      return { channel, status: "sent", attempts: attempt };
    }
    catch (caught) {
      error = caught instanceof Error ? caught.message : "Unknown notification error.";
      console.error("airlane_notification_failed", { channel, attempt, error });
      await recordNotification(bookingId, channel, "failed", attempt, error);
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 700));
    }
  }
  return { channel, status: "failed", attempts: 3, error };
}

function isOkResponse(response: Response, service: string) {
  if (!response.ok) throw new Error(`${service} returned HTTP ${response.status}.`);
}

async function email(to: string, subject: string, body: string, html: string) {
  const key = process.env.RESEND_API_KEY, from = process.env.AIRLANE_EMAIL_FROM;
  if (!key || !from) throw new Error("Email integration is not configured.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text: body, html }), signal: AbortSignal.timeout(10000),
  });
  isOkResponse(response, "Email provider");
}

export async function sendBookingNotifications(b: Booking): Promise<Delivery[]> {
  const text = [`Hi ${b.name}, your Airlane airport ride has been booked.`, ...details(b), "Our team will coordinate your ride shortly."].join("\n");
  const htmlRows = details(b).map(row => {
    const split = row.indexOf(":");
    return `<tr><td style="padding:8px;border-bottom:1px solid #eeeeF4;color:#656477;font-size:13px">${escapeHtml(row.slice(0,split))}</td><td style="padding:8px;border-bottom:1px solid #eeeeF4;color:#17143b;font-size:13px;font-weight:600">${escapeHtml(row.slice(split+1).trim())}</td></tr>`;
  }).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f7f7fb;font-family:Arial,sans-serif;color:#17143b"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px"><tr><td align="center"><table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#fff;border-radius:18px;overflow:hidden"><tr><td style="padding:24px 26px;background:#261a66;color:#fff"><span style="color:#ff7a23;font-size:22px">➤</span> <b style="font-size:22px">Airlane</b><div style="font-size:12px;margin-top:5px;color:#e7e3fa">Airport Pickup &amp; Drop</div></td></tr><tr><td style="padding:24px 26px 8px"><h1 style="font-size:22px;margin:0 0 9px">Booking confirmed</h1><p style="font-size:14px;line-height:1.5;color:#5d5c72;margin:0">Hi ${escapeHtml(b.name)}, your airport ride has been saved. Here are your trip details:</p></td></tr><tr><td style="padding:14px 20px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${htmlRows}</table><p style="font-size:12px;line-height:1.5;color:#5d5c72;margin:18px 0 4px">Our team will contact you to coordinate your ride. This fare is an estimate; no online payment was collected.</p><p style="font-size:12px;color:#5d5c72;margin:16px 0 0">Need help? ${escapeHtml(process.env.AIRLANE_SUPPORT_PHONE || "+91 98765 43210")} · ${escapeHtml(process.env.AIRLANE_SUPPORT_EMAIL || "support@airlane.in")}</p></td></tr></table></td></tr></table></body></html>`;
  const tasks: Promise<Delivery>[] = [];
  const adminEmail = process.env.AIRLANE_ADMIN_NOTIFICATION_EMAIL;
  if (adminEmail && process.env.RESEND_API_KEY && process.env.AIRLANE_EMAIL_FROM) {
    tasks.push(withRetry(() => email(adminEmail, `New Airlane booking ${b.id}`, `Passenger: ${b.name} · ${b.phone}\nEmail: ${b.email || "Not provided"}\n${details(b).join("\n")}`, html), "admin_email", b.id));
  } else tasks.push(Promise.resolve({ channel: "admin_email", status: "not_configured", attempts: 0 }));
  const result = await Promise.all(tasks);
  for (const item of result) {
    console.info("airlane_notification_result", { bookingId: b.id, ...item });
    if (item.status === "not_configured") await recordNotification(b.id, item.channel, item.status, item.attempts, item.error);
  }
  return result;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

