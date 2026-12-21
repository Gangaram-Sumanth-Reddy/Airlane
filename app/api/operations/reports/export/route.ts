import writeWorkbook from "write-excel-file/node";
import { authorize } from "@/lib/admin-auth";
import { audit, requireValue, transaction } from "@/lib/platform/db";
import { failure } from "@/lib/platform/http";
import { reportTypes, type ReportKind } from "@/lib/platform/report-types";
import { report } from "@/lib/platform/reports";

import { csvCell } from "@/lib/platform/csv";

export async function GET(request: Request) {
  try {
    const actor = await authorize("reports","export");
    const params = new URL(request.url).searchParams;
    const format = params.get("format");
    requireValue(format === "csv" || format === "xlsx", "Choose CSV or XLSX.");
    const data = await transaction(async (tx) => {
      const result = await report(tx, params, true);
      await audit(
        tx,
        actor.id,
        "reports.export",
        result.kind,
        result.from + " to " + result.to,
      );
      return result;
    });
    const keys = reportTypes[data.kind as ReportKind].columns;
    const grid = [
      keys,
      ...data.rows.map((row) => keys.map((k) => row[k] ?? "")),
      [],["Report",reportTypes[data.kind as ReportKind].label],["From",data.from],["Through",data.to],["Generated (UTC)",data.generatedAt],
      ...["status","trip","vehicle","driver","route"].filter(k=>params.get(k)).map(k=>[k,params.get(k)!]),
    ];
    const body =
      format === "csv"
        ? "\uFEFF" + grid.map((row) => row.map(csvCell).join(",")).join("\r\n")
        : await writeWorkbook(grid).toBuffer();
    return new Response(
      typeof body === "string" ? body : new Uint8Array(body),
      {
        headers: {
          "Content-Type":
            format === "csv"
              ? "text/csv; charset=utf-8"
              : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="airlane-' +
            data.kind +
            "-" +
            data.from +
            "-" +
            data.to +
            "." +
            format +
            '"',
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch (e) {
    return failure(e);
  }
}
