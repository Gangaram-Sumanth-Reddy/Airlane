import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)) as Buffer;
  return salt + "." + hash.toString("hex");
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hex] = stored.split(".");
  const actual = (await derive(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hex || "", "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
