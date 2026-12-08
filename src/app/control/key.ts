import "server-only";
import { createHash } from "node:crypto";

export const CONTROL_COOKIE = "gg_ctl";

/** Signs the admin passcode to the account, so the cookie is useless on another account. */
export function passKey(userId: string) {
  const code = process.env.ADMIN_PASSCODE ?? "";
  return createHash("sha256").update(`${code}:${userId}`).digest("hex");
}
