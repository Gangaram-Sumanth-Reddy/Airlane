import { z } from "zod";
import sharp from "sharp";
import { checkOrigin, failure } from "@/lib/platform/http";
import { limitRequests, transaction } from "@/lib/platform/db";
import { passenger } from "@/lib/platform/passenger";
import { maxTestimonialPhotoBytes, photoFormatMessage, photoSizeMessage } from "@/lib/testimonial-photo";

export const runtime = "nodejs";

const submissionSchema = z.object({
  id: z.uuid(),
  firstName: z.string().trim().min(1).max(60),
  rating: z.number().int().min(1).max(5),
  story: z.string().trim().min(1).max(1200),
  allowPublication: z.boolean(),
});

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const multipart = contentType.startsWith("multipart/form-data;");
  if (!multipart && !contentType.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  const limit = multipart ? maxTestimonialPhotoBytes + 16384 : 8192;
  if (Number(request.headers.get("content-length")) > limit) {
    return Response.json({ error: photoSizeMessage }, { status: 413 });
  }
  try {
    checkOrigin(request);
    await limitRequests("testimonial-"+(request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown"),10,15);
  } catch(error) { return failure(error); }
  if (!request.body) return new Response(null, { status: 400 });
  let bytesRead = 0;
  const boundedBody = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytesRead += chunk.byteLength;
      if (bytesRead > limit) throw new Error("Submission exceeds the upload limit.");
      controller.enqueue(chunk);
    },
  }));
  const body = new Response(boundedBody, { headers: { "Content-Type": contentType } });
  let submission: unknown;
  let photo: File | undefined;
  try {
    if (multipart) {
      const data = await body.formData();
      const info = data.get("testimonial");
      const attachment = data.get("photo");
      if (typeof info !== "string" || !(attachment instanceof File)) return new Response(null, { status: 400 });
      submission = JSON.parse(info);
      photo = attachment;
    } else {
      submission = await body.json();
    }
  } catch {
    if (bytesRead > limit) return Response.json({ error: photoSizeMessage }, { status: 413 });
    return new Response(null, { status: 400 });
  }
  const result = submissionSchema.safeParse(submission);
  if (!result.success) return new Response(null, { status: 400 });
  const { id, firstName, rating, story, allowPublication } = result.data;
  let photoWebp: Buffer | null = null;
  if (photo) {
    if (photo.size > maxTestimonialPhotoBytes) return Response.json({ error: photoSizeMessage }, { status: 413 });
    try {
      const image = sharp(await photo.arrayBuffer(), { limitInputPixels: 64_000_000 });
      const { format } = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(format)) throw new Error("Unsupported image type");
      photoWebp = await image.autoOrient().resize(768, 768, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    } catch {
      return Response.json({ error: photoFormatMessage }, { status: 422 });
    }
  }

  try {
    const account = await passenger();
    await transaction(tx => tx.rows("INSERT INTO testimonials(id,first_name,rating,story,allow_publication,passenger_id,photo_webp) VALUES(?,?,?,?,?,?," +
      (tx.lock ? "decode(?,'hex')" : "unhex(?)") + ") ON CONFLICT(id) DO NOTHING",
      [id,firstName,rating,story,tx.lock ? String(allowPublication) : Number(allowPublication),account?.id || null,photoWebp?.toString("hex") ?? null]));
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
