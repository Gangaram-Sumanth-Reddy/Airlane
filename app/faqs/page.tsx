import type { Metadata } from "next";
import PassengerSite from "../passenger-site";

import { siteMetadata } from "@/lib/platform/site-metadata";
const defaults: Metadata = {
  title: "Frequently asked questions | Airlane",
  description: "Answers about Bengaluru airport pickups, terminals, vehicle capacity, fares, and managing your Airlane booking.",
};

export const generateMetadata = () => siteMetadata("faqs", defaults);

export default function FaqPage() {
  return <PassengerSite/>;
}
