import { contentOptions } from "./content-options";
import { defaultTemplate, preview } from "./templates";
import { z } from "zod";
import { now, requireValue, type Tx } from "./db";
import type { Actor, Module } from "./modules";

export async function serviceChange(
  tx: Tx,
  mod: Module,
  actor: Actor,
  action: string,
  id: string | undefined,
  revision: number | undefined,
  values: Record<string, unknown>,
  reason: string,
) {
  if (mod === "support" && ["note", "reply", "createCase"].includes(action)) {
    const message = z.string().trim().min(3).max(2500).parse(values.message);
    if (action === "createCase") {
      const v = z
        .object({
          name: z.string().trim().min(2).max(100),
          email: z.union([z.email(), z.literal("")]),
          phone: z.string().trim().min(7).max(30),
          topic: z.string().trim().min(2).max(100),
          priority: z.enum(["Low", "Normal", "High", "Urgent"]),
        })
        .parse(values);
      await tx.rows(
        "INSERT INTO support_cases(id,name,email,phone,topic,priority,status,message,created_at) VALUES(?,?,?,?,?,?,'Open',?,?)",
        [id!, v.name, v.email, v.phone, v.topic, v.priority, message, now()],
      );
    } else {
      const [ticket] = await tx.rows(
        "SELECT * FROM support_cases WHERE id=?" + tx.lock,
        [id || ""],
      );
      requireValue(
        ticket &&
          (actor.role !== "Support" ||
            !ticket.owner ||
            ticket.owner === actor.id),
        "Case unavailable.",
        404,
      );
      requireValue(
        ticket.revision === revision,
        "Refresh this case before replying.",
        409,
      );
      const noteId = crypto.randomUUID(),
        stamp = now();
      if (action === "reply") {
        requireValue(
          ticket.email,
          "Add a passenger email address before replying.",
        );
        const [template] = await tx.rows(
          "SELECT subject,body,version FROM notification_templates WHERE event='support_response' AND active=1",
        );
        const copy = template || defaultTemplate("support_response");
        const rendered = preview(String(copy.subject), String(copy.body), {
          passenger_name: String(ticket.name),
          booking_id: String(ticket.booking_id || ""),
          support_reply: message,
        });
        await tx.rows(
          "INSERT INTO notification_outbox(id,event_id,booking_id,recipient,kind,template_version,subject,body,status,available_at,created_at,reply_to) VALUES(?,?,?,?,'support_response',?,?,?,'Queued',?,?,(SELECT value FROM settings WHERE id='email_reply_to'))",
          [
            crypto.randomUUID(),
            noteId,
            ticket.booking_id,
            ticket.email,
            copy.version,
            rendered.subject,
            rendered.body,
            stamp,
            stamp,
          ],
        );
      }
      await tx.rows(
        "INSERT INTO support_notes(id,case_id,actor,message,status,created_at,visibility) VALUES(?,?,?,?,?,?,?)",
        [
          noteId,
          id!,
          actor.id,
          message,
          ticket.status,
          stamp,
          action === "reply" ? "Email reply" : "Internal",
        ],
      );
      await tx.rows("UPDATE support_cases SET revision=revision+1 WHERE id=?", [
        id!,
      ]);
    }
  } else if (mod === "vehicles" && action === "logService") {
    const service = z
      .object({
        service_type: z.string().trim().min(1).max(80).default("General"),
        document_id: z.union([z.uuid(), z.literal("")]).optional(),
        cost_inr: z.preprocess(
          (v) => (v === "" || v == null ? null : Number(v)),
          z.number().int().min(0).max(10000000).nullable(),
        ),
        serviced_on: z.iso.date(),
        description: z.string().trim().min(3).max(1200),
        next_service_on: z.union([z.iso.date(), z.literal("")]),
      })
      .parse(values);
    requireValue(
      !service.next_service_on ||
        service.next_service_on >= service.serviced_on,
      "The next service must follow the recorded service.",
    );
    requireValue(
      (await tx.rows("SELECT id FROM vehicles WHERE id=?", [id || ""])).length,
      "Vehicle not found.",
      404,
    );
    if (service.document_id)
      requireValue(
        (
          await tx.rows(
            "SELECT id FROM resource_documents WHERE id=? AND vehicle_id=?",
            [service.document_id, id!],
          )
        ).length,
        "Choose a document from this vehicle.",
      );
    await tx.rows(
      "INSERT INTO vehicle_service_records(id,vehicle_id,serviced_on,description,next_service_on,actor,created_at,cost_inr,service_type,document_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
      [
        crypto.randomUUID(),
        id!,
        service.serviced_on,
        service.description,
        service.next_service_on || null,
        actor.id,
        now(),
        service.cost_inr,
        service.service_type,
        service.document_id || null,
      ],
    );
  } else if (mod === "reviews" && ["approve", "reject"].includes(action)) {
    const rows = await tx.rows(
      "UPDATE testimonials SET moderation=?,revision=revision+1 WHERE id=? AND revision=?" +
        (action === "approve" ? " AND allow_publication" : "") +
        " RETURNING id",
      [
        action === "approve" ? "Approved" : "Rejected",
        id || "",
        revision ?? -1,
      ],
    );
    requireValue(
      rows.length,
      "Refresh this review and check publication consent.",
      409,
    );
  } else if (mod === "reviews" && action === "placement") {
    const v = z
      .object({
        featured: z.coerce.number().int().min(0).max(1),
        display_order: z.coerce.number().int().min(0).max(9999),
      })
      .parse(values);
    const rows = await tx.rows(
      "UPDATE testimonials SET featured=?,display_order=?,revision=revision+1 WHERE id=? AND revision=? AND allow_publication AND moderation='Approved' RETURNING id",
      [v.featured, v.display_order, id || "", revision ?? -1],
    );
    requireValue(
      rows.length,
      "Only an approved review with consent can be featured. Refresh and try again.",
      409,
    );
  } else if (mod === "reviews" && ["save", "create"].includes(action)) {
    const v = z
      .object({
        first_name: z.string().trim().min(2).max(80),
        rating: z.coerce.number().int().min(1).max(5),
        story: z.string().trim().min(8).max(1200),
        allow_publication: z.enum(["yes", "no"]).transform((value) => value === "yes"),
      })
      .parse(values);
    if (action === "save") {
      const rows = await tx.rows(
        "UPDATE testimonials SET first_name=?,rating=?,story=?,allow_publication=?,featured=CASE WHEN ?=0 THEN 0 ELSE featured END,revision=revision+1 WHERE id=? AND revision=? RETURNING id",
        [v.first_name, v.rating, v.story, Number(v.allow_publication), Number(v.allow_publication), id || "", revision ?? -1],
      );
      requireValue(rows.length, "Refresh this testimonial before editing.", 409);
    } else {
      await tx.rows(
        "INSERT INTO testimonials(id,first_name,rating,story,allow_publication,moderation,featured,display_order,created_at) VALUES(?,?,?,?,?,'Pending',0,0,?)",
        [id!, v.first_name, v.rating, v.story, Number(v.allow_publication), now()],
      );
    }
  } else if (mod === "reviews" && action === "delete") {
    const rows = await tx.rows(
      "DELETE FROM testimonials WHERE id=? AND revision=? RETURNING id",
      [id || "", revision ?? -1],
    );
    requireValue(rows.length, "Refresh this testimonial before removing it.", 409);
  } else if (
    mod === "content" &&
    ["draft", "publish", "unpublish"].includes(action)
  ) {
    const [old] = await tx.rows(
      "SELECT * FROM site_content WHERE id=?" + tx.lock,
      [id || ""],
    );
    requireValue(
      old && old.revision === revision,
      "This page changed. Refresh before editing.",
      409,
    );
    const copy = z
      .object({
        title: z.string().trim().min(1).max(160),
        body: z.string().trim().min(1).max(14000),
        seo_title: z.string().trim().max(160).default(""),
        seo_description: z.string().trim().max(500).default(""),
      })
      .parse(action === "unpublish" ? old : values);
    if (typeof values.items === "string") {
      try {
        values.items = JSON.parse(values.items);
      } catch {
        requireValue(false, "Check the page sections.");
      }
    }
    const presentation =
      action === "unpublish"
        ? String(old.presentation)
        : JSON.stringify(
            contentOptions.parse({
              ...JSON.parse(String(old.presentation)),
              ...values,
            }),
          );
    if (
      id === "faqs" &&
      action === "publish" &&
      !JSON.parse(presentation).items?.length
    )
      requireValue(
        copy.body
          .split(/\n\s*\n/)
          .every((block) => block.trim().includes("\n")),
        "Enter questions and answers on separate lines, with a blank line between pairs.",
      );
    if (action === "publish")
      await tx.rows(
        "UPDATE site_content SET title=?,body=?,seo_title=?,seo_description=?,presentation=?,published=1,revision=revision+1 WHERE id=?",
        [
          copy.title,
          copy.body,
          copy.seo_title,
          copy.seo_description,
          presentation,
          id!,
        ],
      );
    else
      await tx.rows(
        "UPDATE site_content SET revision=revision+1" +
          (action === "unpublish" ? ",published=0" : "") +
          " WHERE id=?",
        [id!],
      );
    await tx.rows(
      "INSERT INTO content_versions(id,page_id,version,title,body,seo_title,seo_description,state,actor,created_at,presentation) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      [
        crypto.randomUUID(),
        id!,
        Number(revision) + 1,
        copy.title,
        copy.body,
        copy.seo_title,
        copy.seo_description,
        action === "draft"
          ? "Draft"
          : action === "publish"
            ? "Published"
            : "Unpublished",
        actor.id,
        now(),
        presentation,
      ],
    );
  } else if (mod === "passengers" && ["block", "unblock"].includes(action)) {
    requireValue(reason.length >= 3, "Enter a reason for this account change.");
    const rows = await tx.rows(
      "UPDATE passengers SET status=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id",
      [action === "block" ? "Blocked" : "Active", id || "", revision ?? -1],
    );
    requireValue(rows.length, "Account changed. Refresh before editing.", 409);
    if (action === "block")
      await tx.rows("DELETE FROM passenger_sessions WHERE passenger_id=?", [
        id!,
      ]);
  } else return false;
  return true;
}
