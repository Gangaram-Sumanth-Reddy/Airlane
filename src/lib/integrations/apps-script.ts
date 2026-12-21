import type { ServerEnv } from "../env";

export type SheetBooking = {
  id: string;
  createdAt: string;
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  tripType: string;
  pickup: string;
  dropoff: string;
  travelDate: string;
  pickupTime: string;
  flightNumber: string;
  adults: number;
  children: number;
  passengers: number;
  luggage: number;
  oversizedLuggage: boolean;
  vehicleId: string;
  vehicleName: string;
  specialRequests: string;
  status: "REQUEST_RECEIVED";
  confirmedFare: "";
  driverName: "";
  vehicleRegistration: "";
};

type SheetSuccess = { ok: true; id: string; created: boolean };
type SheetFailure = { ok: false; status: number; error: string; code?: string };

const NOT_CONFIGURED =
  "We could not save this request because booking storage is not set up yet. Please call Airlane or WhatsApp us. Nothing was confirmed.";

function allowedScriptUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "script.google.com";
  } catch {
    return false;
  }
}

function allowedRedirect(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "script.google.com" || url.hostname === "script.googleusercontent.com");
  } catch {
    return false;
  }
}

async function postToScript(url: string, secret: string, body: string) {
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${secret}`,
  };
  let response = await fetch(url, {
    method: "POST",
    headers,
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location || !allowedRedirect(new URL(location, url).toString())) {
      throw Object.assign(new Error("redirect_rejected"), { code: "redirect_rejected" });
    }
    response = await fetch(new URL(location, url), {
      method: "POST",
      headers,
      body,
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
  }

  return response;
}

export async function appendBooking(
  env: Pick<ServerEnv, "appsScriptUrl" | "bookingSharedSecret">,
  idempotencyKey: string,
  booking: SheetBooking,
): Promise<SheetSuccess | SheetFailure> {
  if (!env.appsScriptUrl || !env.bookingSharedSecret) {
    return { ok: false, status: 503, error: NOT_CONFIGURED, code: "not_configured" };
  }
  if (!allowedScriptUrl(env.appsScriptUrl)) {
    console.error("booking_save_failed reason=script_url");
    return { ok: false, status: 503, error: NOT_CONFIGURED, code: "script_url" };
  }

  try {
    const response = await postToScript(
      env.appsScriptUrl,
      env.bookingSharedSecret,
      JSON.stringify({ secret: env.bookingSharedSecret, kind: "booking", idempotencyKey, booking }),
    );
    const text = await response.text();
    let payload: { ok?: boolean; id?: string; created?: boolean; error?: string } | null = null;
    try {
      payload = JSON.parse(text) as { ok?: boolean; id?: string; created?: boolean; error?: string };
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.ok || typeof payload.id !== "string" || payload.id.length === 0) {
      const code = payload?.error || `http_${response.status}`;
      console.error(`booking_save_failed reason=${code}`);
      return {
        ok: false,
        status: response.status === 401 || code === "unauthorized" ? 502 : 502,
        error: "We could not save this request. Nothing was confirmed. Please try again, or call Airlane.",
        code,
      };
    }

    return { ok: true, id: payload.id, created: payload.created !== false };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.error(`booking_save_failed reason=${timedOut ? "timeout" : "network"}`);
    if (timedOut) {
      return {
        ok: false,
        status: 504,
        error: "The request timed out. Nothing was confirmed. Please try again, or call Airlane.",
        code: "timeout",
      };
    }
    return {
      ok: false,
      status: 502,
      error: "We could not reach the booking service. Nothing was confirmed. Please try again, or call Airlane.",
      code: "network",
    };
  }
}
