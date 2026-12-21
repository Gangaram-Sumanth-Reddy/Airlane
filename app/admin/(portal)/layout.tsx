import { currentStaff } from "@/lib/admin-auth";
import { StaffSignIn, Workspace } from "../workspace";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const actor=await currentStaff();
  if (!actor) return <StaffSignIn/>;
  return <Workspace actor={actor}>{children}</Workspace>;
}
