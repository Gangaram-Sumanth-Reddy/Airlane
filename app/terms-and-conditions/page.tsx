import type { Metadata } from "next";
import PassengerSite from "../passenger-site";

import { siteMetadata } from "@/lib/platform/site-metadata";
const defaults: Metadata = {
  title: "Terms & Conditions | Airlane",
  description: "The booking terms for Airlane airport pickups and drop-offs, including confirmation, fare estimates, driver assignment, changes and cancellations.",
};

export const generateMetadata = () => siteMetadata("terms", defaults);

export default function TermsPage() {
  return <PassengerSite/>;
}
