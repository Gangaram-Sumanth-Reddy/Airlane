import sharp from "sharp";
import { authorize } from "@/lib/admin-auth";
import { audit, Problem, transaction, requireValue } from "@/lib/platform/db";
import { auditSnapshot } from "@/lib/platform/audit-snapshot";
import { checkOrigin, failure } from "@/lib/platform/http";
import { maxTestimonialPhotoBytes, photoFormatMessage, photoSizeMessage, testimonialPhotoTypes } from "@/lib/testimonial-photo";
import { z } from "zod";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const id = z.uuid().parse((await context.params).id);
    const staff = new URL(request.url).searchParams.get("scope") === "staff";
    if (staff) await authorize("reviews");
    const [photo] = await transaction((tx) =>
      tx.rows(
        "SELECT " +
          (tx.lock ? "encode(photo_webp,'hex')" : "hex(photo_webp)") +
          " AS hex FROM testimonials WHERE id=? AND photo_webp IS NOT NULL" +
          (staff ? "" : " AND allow_publication AND moderation='Approved'"),
        [id],
      ),
    );
    requireValue(photo, "Photo unavailable.", 404);
    return new Response(Buffer.from(String(photo.hex), "hex"), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return failure(e);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    checkOrigin(request);
    const staff = await authorize("reviews", "edit");
    const id = z.uuid().parse((await context.params).id);
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > maxTestimonialPhotoBytes + 16384)
      throw new Problem(413, photoSizeMessage);
    const data = await request.formData();
    const file = data.get("photo");
    const revision = z.coerce.number().int().nonnegative().parse(data.get("revision"));
    if (!(file instanceof File)) throw new Problem(400, "Choose a profile photo.");
    if (file.size > maxTestimonialPhotoBytes)
      throw new Problem(413, photoSizeMessage);
    if (!testimonialPhotoTypes.includes(file.type))
      throw new Problem(422, photoFormatMessage);
    let photo: Buffer;
    try {
      const image = sharp(await file.arrayBuffer(), { limitInputPixels: 64_000_000 });
      const metadata = await image.metadata();
      if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format))
        throw new Error("Unsupported image type.");
      photo = await image
        .autoOrient()
        .resize(768, 768, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new Problem(422, photoFormatMessage);
    }
    const result = await transaction(async (tx) => {
      const before = await auditSnapshot(tx, "reviews", id, "photo");
      const rows = await tx.rows(
        "UPDATE testimonials SET photo_webp=" +
          (tx.lock ? "decode(?,'hex')" : "unhex(?)") +
          ",revision=revision+1 WHERE id=? AND revision=? RETURNING id",
        [photo.toString("hex"), id, revision],
      );
      requireValue(rows.length, "This testimonial changed. Refresh before uploading a photo.", 409);
      const after = await auditSnapshot(tx, "reviews", id, "photo");
      const event = await audit(tx, staff.id, "reviews.photo", id, "Profile photo uploaded");
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)", [event, JSON.stringify(before), JSON.stringify(after)]);
      return { ok: true };
    });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    checkOrigin(request);
    const staff = await authorize("reviews", "delete");
    const id = z.uuid().parse((await context.params).id);
    const revision = z.coerce.number().int().nonnegative().parse(
      new URL(request.url).searchParams.get("revision"),
    );
    const result = await transaction(async (tx) => {
      const before = await auditSnapshot(tx, "reviews", id, "photo");
      const rows = await tx.rows(
        "UPDATE testimonials SET photo_webp=NULL,revision=revision+1 WHERE id=? AND revision=? AND photo_webp IS NOT NULL RETURNING id",
        [id, revision],
      );
      requireValue(rows.length, "This photo is already removed or the testimonial changed. Refresh and try again.", 409);
      const after = await auditSnapshot(tx, "reviews", id, "photo");
      const event = await audit(tx, staff.id, "reviews.photo", id, "Profile photo removed");
      await tx.rows("INSERT INTO audit_changes VALUES(?,?,?)", [event, JSON.stringify(before), JSON.stringify(after)]);
      return { ok: true };
    });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}
