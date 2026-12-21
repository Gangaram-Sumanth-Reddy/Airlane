import PassengerSite from "./passenger-site";

import { siteMetadata } from "@/lib/platform/site-metadata";
export const generateMetadata = () => siteMetadata("home", {title:"Airlane"});

export default function HomePage(){
  return <PassengerSite/>;
}
