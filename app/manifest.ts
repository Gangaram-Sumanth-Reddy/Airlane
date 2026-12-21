import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Airlane",
    short_name: "Airlane",
    description: "Book a reliable airport pickup or drop with Airlane.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#261a66",
    icons: [
      { src: "/airlane-shortcut-192.png", sizes: "192x192", type: "image/png" },
      { src: "/airlane-shortcut-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
