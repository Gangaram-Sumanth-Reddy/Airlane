import { authorize } from "@/lib/admin-auth";
import { transaction } from "@/lib/platform/db";
import { failure } from "@/lib/platform/http";
import { can } from "@/lib/platform/modules";

const sources = [
  { module: "bookings", fields: ["id", "name", "phone", "email"], order: "created_at DESC,id" },
  { module: "passengers", fields: ["name", "email", "phone"], order: "name,id" },
  { module: "drivers", fields: ["name", "phone", "licence"], order: "name,id" },
] as const;

export async function GET(request: Request) {
  try {
    const actor = await authorize("dashboard");
    const term = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 120);
    const result = await transaction(async tx => {
      if (!term) {
        const needsAttention = can(actor, "notifications") &&
          (await tx.rows("SELECT 1 FROM notification_outbox WHERE status IN ('Failed','Review required') LIMIT 1")).length > 0;
        return { needsAttention };
      }
      const matches = [];
      if (term.length >= 2) {
        const literal = "%" + term.toLowerCase().replace(/[!%_]/g, c => "!" + c) + "%";
        for (const source of sources) {
          if (!can(actor, source.module)) continue;
          const where = source.fields.map(field => "LOWER(" + field + ") LIKE ? ESCAPE '!'").join(" OR ");
          const rows = await tx.rows("SELECT id,name FROM " + source.module + " WHERE " + where + " ORDER BY " + source.order + " LIMIT 4", source.fields.map(() => literal));
          for (const row of rows) {
            const id = encodeURIComponent(String(row.id));
            const booking = source.module === "bookings";
            matches.push({ group: source.module, label: booking ? String(row.id) : String(row.name || row.id),
              detail: booking ? String(row.name) : "",
              href: "/admin/" + source.module + (booking ? "/" : "?id=") + id });
          }
        }
      }
      return { matches };
    });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}
