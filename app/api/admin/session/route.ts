import { z } from "zod";
import { createHash } from "node:crypto";
import {
  clearAdminSession,
  establishAdminSession,
  currentStaff,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import {
  transaction,
  requireValue,
  limitRequests,
  audit,
} from "@/lib/platform/db";
import { checkPassword } from "@/lib/platform/password";
import { input, failure } from "@/lib/platform/http";
export const runtime = "nodejs";
const login = z.object({
  password: z.string().min(1).max(256),
  email: z.union([z.literal(""), z.email().max(254)]).optional(),
});
export async function GET() {
  return Response.json({ authenticated: !!(await currentStaff()) });
}
export async function POST(req: Request) {
  try {
    const credentials = login.parse(await input(req));
    requireValue(
      (process.env.AIRLANE_SESSION_SECRET?.length ?? 0) >= 32,
      "Staff session signing is not configured.",
      503,
    );
    if (!credentials.email)
      requireValue(
        (process.env.AIRLANE_ADMIN_PASSWORD?.length ?? 0) >= 16,
        "Enter your staff email and password.",
        401,
      );
    const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
      key = "staff-login-" + createHash("sha256").update(ip).digest("hex");
    await limitRequests(key, 8, 15);
    const [staff] = credentials.email
      ? await transaction((tx) =>
          tx.rows(
            "SELECT id,password_hash,revision FROM staff_profiles WHERE email=? AND status='Active'",
            [credentials.email!.toLowerCase()],
          ),
        )
      : [];
    const valid = credentials.email
      ? (await checkPassword(
          credentials.password,
          String(staff?.password_hash || "unused."),
        )) && !!staff
      : verifyAdminPassword(credentials.password);
    requireValue(valid, "The sign-in details did not match.", 401);
    await transaction(async (tx) => {
      await tx.rows("DELETE FROM request_limits WHERE id=?", [key]);
      await audit(
        tx,
        String(staff?.id || "bootstrap"),
        "staff.signin",
        "session",
      );
    });
    await establishAdminSession(
      staff ? String(staff.id) : undefined,
      Number(staff?.revision),
    );
    return Response.json({ authenticated: true });
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE() {
  await clearAdminSession();
  return Response.json({ authenticated: false });
}
