import { cache } from "react";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { adminAuth } from "./firebase-admin";

export type Session = { uid: string; email: string; picture?: string; authTime: number };
/**
 * Who is signed in, or null. Call it from server code only.
 * With cacheComponents on, pages must call it inside a <Suspense> boundary.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  // Say "this needs a real request" before anything below reads the clock.
  await connection();

  const cookie = (await cookies()).get("__session")?.value;
  if (!cookie) return null;
  try {
    // `true` also rejects sessions that were revoked (e.g. after a password change).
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