import Link from "next/link";
import { ZodError } from "zod";
import { Problem } from "@/lib/platform/db";
import { notFound } from "next/navigation";
import { currentStaff } from "@/lib/admin-auth";
import { modules, can } from "@/lib/platform/modules";
import { moduleData } from "@/lib/platform/operations";
import { ModuleScreen, type ScreenData } from "../../module-screen";
import { Heading, ModuleAccess } from "../../operations-ui";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const name = (await params).module,
    def = modules.find((m) => m[0] === name);
  if (!def) notFound();
  const actor = await currentStaff();
  if (!actor) return null;
  if (!can(actor, def[0])) return <ModuleAccess module={def[0]} actor={actor}/>;
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === "string") search.set(k, v);
  let data;
  try { data = await moduleData(def[0], search, actor); }
  catch (error) {
    if (error instanceof Problem && error.status === 404) notFound();
    if (error instanceof ZodError || (error instanceof Problem && error.status < 500)) return <><Heading title={def[1]} description={error instanceof ZodError ? "Check the dates and filters and try again." : error.message}/><Link href={"/admin/"+def[0]}>Clear filters</Link></>;
    throw error;
  }
  return (
    <>

      <ModuleScreen
        key={name + "?" + search}
        actor={actor}
        mayReadBookings={can(actor, "bookings")}
        mod={def[0]}
        data={data as ScreenData}
        query={search.toString()}
      />
    </>
  );
}
