import type { Metadata, Viewport } from "next";
import { SiteFooter } from "./site-footer";
import "./globals.css";
import "./responsive.css";
import "./intro.css";

export const metadata: Metadata = {
  title: "Airlane",
  description: "Book a reliable airport pickup or drop with Airlane.",
  applicationName: "Airlane",
  appleWebApp: {
    capable: true,
    title: "Airlane",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#261a66",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<SiteFooter/></body></html>;
}
