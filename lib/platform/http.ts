import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Problem, requireValue } from "./db";
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    const url = new URL(request.url);
    const canonical = process.env.AIRLANE_PUBLIC_ORIGIN;
    const host = request.headers.get("host");
    const expected = canonical
      ? new URL(canonical).origin
      : host
        ? url.protocol + "//" + host
        : url.origin;
    requireValue(
      origin === expected &&
        request.headers.get("sec-fetch-site") !== "cross-site",
      "Unexpected request origin.",
      403,
    );
  }
}
export async function input(request: Request, maxBytes = 32768) {
  checkOrigin(request);
  requireValue(
    request.headers.get("content-type")?.includes("application/json"),
    "Send a JSON request.",
    415,
  );
  const reader = request.body?.getReader();
  requireValue(reader, "Missing request body.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Problem(413, "Request too large.");
    }
    chunks.push(value);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(text);
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
}
export function failure(e: unknown) {
  if (e instanceof ZodError)
    return NextResponse.json(
      {
        error: e.issues
          .map((i) => [i.path.join("."), i.message].filter(Boolean).join(" · "))
          .join(". "),
      },
      { status: 400 },
    );
  if (e instanceof Problem)
    return NextResponse.json({ error: e.message }, { status: e.status });
  const code = (e as { code?: string })?.code;
  if (code === "23505" || String(e).includes("UNIQUE constraint"))
    return NextResponse.json(
      { error: "A matching record already exists. Refresh and try again." },
      { status: 409 },
    );
  console.error("airlane_platform_error", {
    code: code || "unknown",
    type: e instanceof Error ? e.name : "unknown",
  });
  return NextResponse.json(
    { error: "The service is temporarily unavailable. Please try again." },
    { status: 503 },
  );
}
