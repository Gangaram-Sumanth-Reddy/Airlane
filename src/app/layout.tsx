import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";

import { BottomNav } from "@/components/site/bottom-nav";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { ScreenTransition } from "@/components/site/screen-transition";
import { site } from "@/lib/site";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  weight: ["700"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.siteUrl),
  title: {
    default: "Airlane | Airport Cabs & Transfers in Bengaluru",
    template: "%s | Airlane",
  },
  description: site.description,
  applicationName: site.name,
  appleWebApp: {
    capable: true,
    title: site.name,
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Airlane | Airport Cabs & Transfers in Bengaluru",
    description: site.description,
    siteName: site.name,
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FDFDFF",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${outfit.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">
          <ScreenTransition>{children}</ScreenTransition>
        </main>
        <Footer />
        <BottomNav />
      </body>
    </html>
  );
}
