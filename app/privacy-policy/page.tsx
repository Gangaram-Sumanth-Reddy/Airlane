import type { Metadata } from "next";
import PassengerSite from "../passenger-site";

import { siteMetadata } from "@/lib/platform/site-metadata";
const defaults: Metadata = {
  title: "Privacy Policy | Airlane",
  description: "How Airlane uses booking details, address searches and device storage for Bengaluru airport rides, and how to manage your information.",
};

export const generateMetadata = () => siteMetadata("privacy", defaults);

export default function PrivacyPage() {
  return <PassengerSite/>;
}
