import type { MetadataRoute } from "next";

import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Airlane",
    short_name: "Airlane",
    description: site.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FDFDFF",
    theme_color: "#FDFDFF",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
