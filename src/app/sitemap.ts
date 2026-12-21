import type { MetadataRoute } from "next";

import { site } from "@/lib/site";

const paths = ["", "/book", "/book/status", "/airport-transfers", "/corporate", "/about", "/contact", "/privacy", "/terms", "/cancellation"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({
    url: `${site.siteUrl}${path || "/"}`,
    lastModified: new Date("2026-10-27"),
    changeFrequency: path === "" || path === "/book" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}
