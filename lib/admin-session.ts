import { cache } from "react";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { adminAuth } from "./firebase-admin";
import type { Session } from "./session";

export const ADMIN_COOKIE = "__admin_session";

/** Who is signed in to the ADMIN area (separate from the customer session). */
export const getAdminSession = cache(async (): Promise<Session | null> => {
  await connection();
  const cookie = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const decoded = await adminAuth.verifySessionCookie(cookie, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? "",
      picture: typeof decoded.picture === "string" ? decoded.picture : undefined,
      authTime: decoded.auth_time,
    };
  } catch {
    return null;
  }
});