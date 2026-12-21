import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { audit, now, requireValue, transaction, type Tx } from "./db";
import { roles, type Actor } from "./modules";
import { hashPassword } from "./password";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function invite(tx: Tx, actor: Actor, input: unknown) {
  requireValue(
    actor.role === "Super Admin",
    "Administrator access required.",
    403,
  );
  const v = z
    .object({
      name: z.string().trim().min(1).max(160),
      email: z.email().max(254),
      role: z.enum(roles),
      department: z.string().trim().max(160).default(""),
    })
    .parse(input);
  const id = crypto.randomUUID(),
    token = randomBytes(32).toString("base64url"),
    stamp = now();
  await tx.rows(
    "INSERT INTO staff_profiles(id,password_hash,name,email,role,department,status) VALUES(?,?,?,?,?,?,'Inactive')",
    [id, "invited", v.name, v.email.toLowerCase(), v.role, v.department],
  );
  await tx.rows(
    "INSERT INTO staff_invitations(staff_id,token_hash,expires_at,revision,created_at) VALUES(?,?,?,?,?)",
    [
      id,
      digest(token),
      new Date(Date.now() + 2 * 86400000).toISOString(),
      1,
      stamp,
    ],
  );
  await audit(tx, actor.id, "staff.invite", id);
  return { id, invitation: "/staff-invitation#" + token };
}
export async function acceptInvite(input: unknown) {
  const v = z
    .object({
      token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      password: z.string().min(16).max(256),
    })
    .parse(input);
  const key = digest(v.token),
    password = await hashPassword(v.password);
  return transaction(async (tx) => {
    const [inv] = await tx.rows(
      "SELECT * FROM staff_invitations WHERE token_hash=? AND accepted_at IS NULL AND expires_at>?" +
        tx.lock,
      [key, now()],
    );
    requireValue(inv, "This invitation is invalid or expired.", 400);
    const rows = await tx.rows(
      "UPDATE staff_profiles SET password_hash=?,status='Active',revision=revision+1 WHERE id=? AND revision=? AND status='Inactive' RETURNING id",
      [password, inv.staff_id, inv.revision],
    );
    requireValue(rows.length, "This invitation was superseded.", 409);
    await tx.rows(
      "UPDATE staff_invitations SET accepted_at=? WHERE staff_id=?",
      [now(), inv.staff_id],
    );
    await audit(
      tx,
      String(inv.staff_id),
      "staff.acceptInvitation",
      String(inv.staff_id),
    );
  });
}
