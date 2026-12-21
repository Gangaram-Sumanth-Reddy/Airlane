import { createHash } from "node:crypto";
import { acceptInvite } from "@/lib/platform/staff-invitations";
import { limitRequests } from "@/lib/platform/db";
import { input, failure } from "@/lib/platform/http";
export async function POST(r: Request) {
  try {
    const body = await input(r);
    await limitRequests(
      "accept-invite-" +
        createHash("sha256")
          .update(r.headers.get("x-forwarded-for") || "local")
          .digest("hex"),
      12,
      15,
    );
    await acceptInvite(body);
    return Response.json({ accepted: true });
  } catch (e) {
    return failure(e);
  }
}
