import { z } from "zod";
const link = z
  .string()
  .trim()
  .max(2048)
  .default("")
  .refine((v) => {
    if (!v) return true;
    if (v.startsWith("/") && !v.startsWith("//") && !v.includes("\\"))
      return true;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use an HTTPS URL or a local page path.");
const date = z.union([z.iso.date(), z.literal("")]).default("");
const item = z
  .object({
    title: z.string().trim().min(1).max(180),
    body: z.string().trim().min(1).max(3000),
    category: z.string().max(100).default(""),
    image_url: link,
    image_alt: z.string().trim().max(250).default(""),
    visible: z.boolean().default(true),
  })
  .refine((i) => !i.image_url || i.image_alt, "Describe each image.");
export type ContentItem = z.infer<typeof item>;
export const contentOptions = z
  .object({
    items: z.array(item).max(30).default([]),
    image_url: link,
    image_alt: z.string().trim().max(250).default(""),
    cta_label: z.string().trim().max(80).default(""),
    cta_url: link,
    starts: date,
    ends: date,
    og_title: z.string().trim().max(160).default(""),
    og_description: z.string().trim().max(500).default(""),
    social_image: link,
    canonical: link,
    indexing: z
      .enum(["Allow indexing", "Hide from search"])
      .default("Allow indexing"),
  })
  .refine(
    (v) => !v.image_url || v.image_alt,
    "Describe the image for screen readers.",
  )
  .refine(
    (v) => Boolean(v.cta_label) === Boolean(v.cta_url),
    "Enter both the action label and destination.",
  )
  .refine(
    (v) => !v.starts || !v.ends || v.starts <= v.ends,
    "End date must follow start date.",
  );
export type ContentOptions = z.infer<typeof contentOptions>;
