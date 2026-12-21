import type { ServerEnv } from "../env";

export async function notifyOperations(
  env: ServerEnv,
  event: "booking.created" | "enquiry.created",
  body: unknown,
): Promise<"skipped" | "sent" | "failed"> {
  if (!env.webhookUrl) return "skipped";

  try {
    const response = await fetch(env.webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.webhookSecret}`,
      },
      body: JSON.stringify({ event, sentAt: new Date().toISOString(), record: body }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`ops_webhook_failed event=${event} status=${response.status}`);
      return "failed";
    }
    return "sent";
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`ops_webhook_failed event=${event} name=${name}`);
    return "failed";
  }
}
