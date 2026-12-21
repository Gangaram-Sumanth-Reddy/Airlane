import { z } from "zod";
import { authorize } from "@/lib/admin-auth";
import { audit, now, requireValue, transaction } from "@/lib/platform/db";
import { failure, input } from "@/lib/platform/http";

type Context = { params: Promise<{ module: string }> };
async function resource(
  context: Context,
  permission: "view" | "edit" | "approve" = "view",
) {
  const module = z
    .enum(["drivers", "vehicles", "support"])
    .parse((await context.params).module);
  return {
    module,
    column:
      module === "support"
        ? "case_id"
        : module === "drivers"
          ? "driver_id"
          : "vehicle_id",
    actor: await authorize(module, permission),
  };
}
const upload = z.object({
  replaces: z.uuid().nullish(),
  owner: z.string().min(1).max(80),
  document_type: z.string().trim().min(2).max(80),
  reference: z.string().trim().min(1).max(120),
  expires_on: z.union([z.iso.date(), z.literal("")]),
  file_name: z.string().trim().min(1).max(200),
  file_data: z.base64().min(4).max(2796204),
});
export async function POST(request: Request, context: Context) {
  try {
    const r = await resource(context, "edit"),
      v = upload.parse(await input(request, 2850000));
    const bytes = Buffer.from(v.file_data, "base64");
    requireValue(
      bytes.length <= 2 * 1024 * 1024,
      "Document must be at most 2 MB.",
      413,
    );
    const mime =
      bytes.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          ? "image/png"
          : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
            ? "image/jpeg"
            : "";
    requireValue(mime, "Choose a PDF, PNG or JPEG file.");
    if (r.module === "drivers" && v.document_type.toLowerCase() === "profile photo") {
      requireValue(mime.startsWith("image/"), "Choose a JPEG or PNG for the profile photo.");
    }
    const id = crypto.randomUUID();
    await transaction(async (tx) => {
      if (r.module === "support") {
        const [ticket] = await tx.rows(
          "SELECT owner FROM support_cases WHERE id=?" + tx.lock,
          [v.owner],
        );
        requireValue(
          ticket &&
            (r.actor.role !== "Support" ||
              !ticket.owner ||
              ticket.owner === r.actor.id),
          "Case unavailable.",
          404,
        );
        await tx.rows(
          "INSERT INTO support_attachments VALUES(?,?,?,?,?,?,?,?,?)",
          [
            id,
            v.owner,
            v.document_type,
            v.reference,
            v.file_name,
            mime,
            v.file_data,
            now(),
            r.actor.id,
          ],
        );
        await audit(tx, r.actor.id, "support.attachment", v.owner, id);
        return;
      }
      requireValue(
        (await tx.rows("SELECT id FROM " + r.module + " WHERE id=?", [v.owner]))
          .length,
        "Resource not found.",
        404,
      );
      await tx.rows(
        "INSERT INTO resource_documents(id," +
          r.column +
          ",document_type,reference,expires_on,file_name,mime,file_data,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)",
        [
          id,
          v.owner,
          v.document_type,
          v.reference,
          v.expires_on || null,
          v.file_name,
          mime,
          v.file_data,
          now(),
          r.actor.id,
        ],
      );
      if (v.replaces) {
        const updated = await tx.rows(
          "UPDATE resource_documents SET replaced_by=? WHERE id=? AND " +
            r.column +
            "=? AND replaced_by IS NULL RETURNING id",
          [id, v.replaces, v.owner],
        );
        requireValue(
          updated.length,
          "This document was already replaced or belongs to another record.",
          409,
        );
      }
      await audit(
        tx,
        r.actor.id,
        v.replaces ? "document.replace" : "document.add",
        v.owner,
        id,
      );
    });
    return Response.json({ id }, { status: 201 });
  } catch (e) {
    return failure(e);
  }
}
export async function GET(request: Request, context: Context) {
  try {
    const r = await resource(context),
      id = z.uuid().parse(new URL(request.url).searchParams.get("id"));
    const [row] = await transaction((tx) =>
      r.module === "support"
        ? tx.rows(
            "SELECT a.file_name,a.mime,a.file_data FROM support_attachments a JOIN support_cases c ON c.id=a.case_id WHERE a.id=?" +
              (r.actor.role === "Support"
                ? " AND (c.owner IS NULL OR c.owner=?)"
                : ""),
            r.actor.role === "Support" ? [id, r.actor.id] : [id],
          )
        : tx.rows(
            "SELECT file_name,mime,file_data FROM resource_documents WHERE id=? AND " +
              r.column +
              " IS NOT NULL",
            [id],
          ),
    );
    requireValue(row, "Document unavailable.", 404);
    const preview = new URL(request.url).searchParams.get("preview") === "1";
    return new Response(Buffer.from(String(row.file_data), "base64"), {
      headers: {
        "Content-Type": preview ? String(row.mime) : "application/octet-stream",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "Content-Disposition":
          (preview ? "inline" : "attachment") +
          "; filename*=UTF-8''" +
          encodeURIComponent(String(row.file_name)),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return failure(e);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const r = await resource(context, "approve"),
      v = z
        .object({
          id: z.uuid(),
          owner: z.string(),
          previous: z.enum(["Pending", "Verified", "Rejected"]),
          status: z.enum(["Verified", "Rejected"]),
        })
        .parse(await input(request));
    requireValue(
      r.module !== "support",
      "Case attachments do not use verification.",
    );
    await transaction(async (tx) => {
      const updated = await tx.rows(
        "UPDATE resource_documents SET verification=?,verified_by=?,verified_at=? WHERE id=? AND " +
          r.column +
          "=? AND verification=? AND replaced_by IS NULL RETURNING id",
        [v.status, r.actor.id, now(), v.id, v.owner, v.previous],
      );
      requireValue(
        updated.length,
        "Document changed. Refresh before reviewing.",
        409,
      );
      await audit(
        tx,
        r.actor.id,
        "document." + v.status.toLowerCase(),
        v.owner,
        v.id,
      );
    });
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
