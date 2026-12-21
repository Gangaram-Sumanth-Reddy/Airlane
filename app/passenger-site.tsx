import { connection } from "next/server";
import AirlaneApp from "./airlane-app";
import { transaction } from "@/lib/platform/db";
import { website } from "@/lib/platform/public-site";

export default async function PassengerSite() {
  await connection();
  // Booking and account APIs report availability independently of public copy.
  const initialWebsite = await transaction(website).catch(() => undefined);
  return <AirlaneApp initialWebsite={initialWebsite} />;
}
