import PassengerSite from "../passenger-site";

import { siteMetadata } from "@/lib/platform/site-metadata";
export async function generateMetadata({params}:{params:Promise<{segments:string[]}>}) {
  return (await params).segments.join("/") === "about-airlane" ? siteMetadata("about",{title:"About Airlane"}) : {};
}
export default function AirlaneScreenPage(){
  return <PassengerSite/>;
}
