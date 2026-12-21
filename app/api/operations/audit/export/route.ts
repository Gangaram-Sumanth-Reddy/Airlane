import { authorize } from "@/lib/admin-auth";
import { moduleData } from "@/lib/platform/operations";
import { audit, transaction } from "@/lib/platform/db";
import { csvCell } from "@/lib/platform/csv";
import { failure } from "@/lib/platform/http";

export async function GET(request: Request) {
  try {
    const actor = await authorize("audit", "export"),
      query = new URL(request.url).searchParams;
    query.delete("id");
    const data = await moduleData("audit", query, actor, true);
    const keys = ["created_at", "actor", "action", "target", "reason"] as const;
    const rows = data.rows || [];
    const csv = [
      keys.join(","),
      ...rows.map((r) =>
        keys
          .map((k) => csvCell((r as Record<string, string>)[k] ?? ""))
          .join(","),
      ),
    ].join("\r\n");
    await transaction((tx) =>
      audit(tx, actor.id, "audit.export", "audit", rows.length + " events"),
    );
    return new Response("\uFEFF" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=airlane-audit.csv",
        "Cache-Control": "private,no-store",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
