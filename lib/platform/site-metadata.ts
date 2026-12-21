import { connection } from "next/server";
import type { Metadata } from "next";
import { transaction } from "./db";

export async function siteMetadata(
  id: string,
  fallback: Metadata,
): Promise<Metadata> {
  await connection();
  try {
    const [copy] = await transaction((tx) =>
      tx.rows(
        "SELECT seo_title,seo_description,presentation FROM site_content WHERE id=? AND published=1",
        [id],
      ),
    );
    const options=JSON.parse(String(copy?.presentation||"{}"));
    return {
      ...fallback,
      ...(options.canonical?{alternates:{...fallback.alternates,canonical:options.canonical}}:{}),
      ...(options.indexing==="Hide from search"?{robots:{index:false,follow:false}}:{}),
      ...(options.og_title||options.og_description||options.social_image?{openGraph:{...fallback.openGraph,title:options.og_title||copy?.seo_title,description:options.og_description||copy?.seo_description,...(options.social_image?{images:[options.social_image]}:{})}}:{}),
      title: String(copy?.seo_title || fallback.title || "Airlane"),
      description: String(
        copy?.seo_description ||
          fallback.description ||
          "Book a Bengaluru airport transfer with Airlane.",
      ),
    };
  } catch {
    return fallback;
  }
}
