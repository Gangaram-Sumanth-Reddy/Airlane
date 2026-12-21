import { after } from "next/server";
import { authorize } from "@/lib/admin-auth";
import { modules } from "@/lib/platform/modules";
import { moduleData, mutate } from "@/lib/platform/operations";
import { requireValue } from "@/lib/platform/db";
import { input, failure } from "@/lib/platform/http";
import { deliver } from "@/lib/platform/email";
type Context = { params: Promise<{ module: string }> };
async function access(c: Context) {
  const { module } = await c.params;
  const item = modules.find((m) => m[0] === module);
  requireValue(item, "Unknown module.", 404);
  return { module: item[0], actor: await authorize(item[0]) };
}
export async function GET(r: Request, c: Context) {
  try {
    const a = await access(c);
    return Response.json(
      await moduleData(a.module, new URL(r.url).searchParams, a.actor),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(r: Request, c: Context) {
  try {
    const a = await access(c),
      body = await input(r), result = await mutate(a.module, a.actor, body);

    if (a.module === "dispatch" || (a.module === "templates" && ["test","sendCustom"].includes(body.action)) || (a.module === "notifications" && body.action === "retry"))
      after(() => deliver(5).then(() => {}));
    return Response.json(result);
  } catch (e) {
    return failure(e);
  }
}
