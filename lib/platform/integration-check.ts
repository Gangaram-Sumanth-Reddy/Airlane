import { audit, now, Problem, transaction } from "./db";
import type { Actor } from "./modules";
import { getSupportContacts } from "../support-contacts";
import { directionsUrl } from "./directions";
type Result = { result: string; detail: string };
async function providerCheck(
  url: string,
  headers: Record<string, string>,
  kind: "auth" | "domains",
): Promise<Result> {
  try {
    const response = await fetch(url, {
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok)
      return {
        result:
          response.status === 401 || response.status === 403
            ? "Access restricted"
            : "Degraded",
        detail: "Provider responded with HTTP " + response.status + ".",
      };
    if (kind === "domains") {
      const body = await response.json(),
        sender = (process.env.AIRLANE_EMAIL_FROM || "")
          .match(/@([^>\s]+)>?$/)?.[1]
          ?.toLowerCase();
      const domain = Array.isArray(body.data)
        ? body.data.find(
            (d: { name: string }) => String(d.name).toLowerCase() === sender,
          )
        : null;
      return {
        result:
          domain?.status === "verified" ? "Connected" : "Needs verification",
        detail:
          domain?.status === "verified"
            ? "Configured sender domain is verified."
            : "Provider responded. Verification of the configured sender domain is outstanding.",
      };
    }
    return {
      result: "Connected",
      detail: "Supabase Auth health endpoint responded.",
    };
  } catch {
    return {
      result: "Unavailable",
      detail: "The provider could not be reached during this check.",
    };
  }
}
export async function checkIntegration(id: string, actor: Actor) {
  let check: Result;
  switch (id) {
    case "operational-database":
      await transaction((tx) => tx.rows("SELECT 1 AS healthy"));
      check = {
        result: "Connected",
        detail: "A database query completed successfully.",
      };
      break;
    case "supabase-phone-auth":
      check =
        process.env.SUPABASE_URL &&
        (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY)
          ? await providerCheck(
              new URL("/auth/v1/health", process.env.SUPABASE_URL).href,
              {
                apikey: (process.env.SUPABASE_PUBLISHABLE_KEY ||
                  process.env.SUPABASE_ANON_KEY)!,
              },
              "auth",
            )
          : {
              result: "Setup required",
              detail:
                "Configure the Supabase project URL and public authentication key.",
            };
      break;
    case "resend":
      check =
        process.env.RESEND_API_KEY && process.env.AIRLANE_EMAIL_FROM
          ? await providerCheck(
              "https://api.resend.com/domains",
              { Authorization: "Bearer " + process.env.RESEND_API_KEY },
              "domains",
            )
          : {
              result: "Setup required",
              detail: "Configure the sender address and Resend credentials.",
            };
      break;
    case "whatsapp-click-to-chat": {
      const [row] = await transaction((tx) =>
        tx.rows("SELECT value FROM settings WHERE id='whatsapp'"),
      );
      const valid = /^[1-9]\d{7,14}$/.test(
        String(row?.value || getSupportContacts().whatsapp),
      );
      check = {
        result: valid ? "Available" : "Setup required",
        detail: valid
          ? "Business number is suitable for a Click-to-Chat link."
          : "Enter an international WhatsApp number in System Settings.",
      };
      break;
    }
    case "google-maps": {
      const url = new URL(directionsUrl("Bengaluru Airport", "Bengaluru"));
      check = {
        result: "Available",
        detail: "Driving directions link generated for " + url.hostname + ".",
      };
      break;
    }
    case "resend-webhooks": {
      const [row] = await transaction((tx) =>
        tx.rows("SELECT MAX(created_at) AS latest FROM delivery_receipts"),
      );
      check = row.latest
        ? {
            result: "Receipt recorded",
            detail: "Latest verified receipt · " + row.latest,
          }
        : {
            result: "Not tested",
            detail: "No verified delivery receipt has arrived.",
          };
      break;
    }
    case "notification-worker": {
      const [row] = await transaction((tx) =>
        tx.rows("SELECT value FROM settings WHERE id='last_worker_run'"),
      );
      check = row
        ? {
            result: "Run recorded",
            detail: "Last completed run · " + row.value,
          }
        : { result: "Not tested", detail: "No worker run has been recorded." };
      break;
    }
    default:
      throw new Problem(404, "Unknown integration.");
  }
  const checkedAt = now();
  await transaction(async (tx) => {
    await tx.rows(
      "INSERT INTO integration_checks VALUES(?,?,?,?) ON CONFLICT(service) DO UPDATE SET result=excluded.result,detail=excluded.detail,checked_at=excluded.checked_at",
      [id, check.result, check.detail, checkedAt],
    );
    await audit(tx, actor.id, "integrations.check", id, check.result);
  });
  return { ok: true, ...check };
}
