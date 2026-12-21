import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { transaction, Problem } from "./platform/db";
import { can, type Actor, type Module, type Permission, type Role } from "./platform/modules";
const COOKIE = "airlane_admin";
const SESSION_SECONDS = 60 * 60 * 8;

function secret() {
  const value = process.env.AIRLANE_SESSION_SECRET;
  if (!value || value.length < 32)
    throw new Error(
      "AIRLANE_SESSION_SECRET must contain at least 32 characters.",
    );
  return value;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function verifyAdminPassword(password: string) {
  const expected = process.env.AIRLANE_ADMIN_PASSWORD;
  if (!expected || expected.length < 16) return false;
  const actualHash = createHmac("sha256", "airlane-admin-password")
    .update(password)
    .digest();
  const expectedHash = createHmac("sha256", "airlane-admin-password")
    .update(expected)
    .digest();
  return timingSafeEqual(actualHash, expectedHash);
}

export async function establishAdminSession(
  staffId?: string,
  revision?: number,
) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = Buffer.from(
    JSON.stringify({ role: "admin", exp, staffId, revision }),
  ).toString("base64url");
  const jar = await cookies();
  jar.set(COOKIE, `${payload}.${signature(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function clearAdminSession() {
  const jar = await cookies();
  jar.set(COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export async function currentStaff(): Promise<Actor | null> {
  try {
    const value = (await cookies()).get(COOKIE)?.value;
    if (!value) return null;
    const [payload, supplied] = value.split(".");
    if (!payload || !supplied) return null;
    const expected = signature(payload);
    const a = Buffer.from(supplied),
      b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { role?: string; exp?: number; staffId?: string; revision?: number };
    if (
      session.role !== "admin" ||
      typeof session.exp !== "number" ||
      session.exp <= Date.now() / 1000
    )
      return null;
    if (!session.staffId)
      return {
        id: "bootstrap",
        name: "Setup administrator",
        role: "Super Admin",
      };
    return await transaction(async tx => {
      const [row] = await tx.rows("SELECT id,name,role FROM staff_profiles WHERE id=? AND revision=? AND status='Active'", [session.staffId!, session.revision ?? 0]);
      if (!row) return null;
      const entries = await tx.rows("SELECT module,permissions FROM role_permissions WHERE role=?", [row.role]);
      return {id:String(row.id),name:String(row.name),role:row.role as Role,permissions:Object.fromEntries(entries.map(r=>[r.module,JSON.parse(String(r.permissions))]))};
    });
  } catch {
    return null;
  }
}

export async function isAdmin(module: Module = "bookings") {
  const person = await currentStaff();
  return !!person && can(person, module);
}
export async function authorize(module: Module, permission: Permission = "view") {
  const person = await currentStaff();
  if (!person) throw new Problem(401, "Sign in to continue.");
  if (!can(person, module, permission))
    throw new Problem(403, "Your role does not have access to this module.");
  return person;
}
