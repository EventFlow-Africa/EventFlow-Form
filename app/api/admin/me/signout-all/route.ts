import { NextResponse } from "next/server";
import { authorizeAdmin, writeAudit } from "@/lib/admin";
import { adminAuth } from "@/lib/firebase-admin";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    await adminAuth.revokeRefreshTokens(auth.admin.uid);
    await writeAudit(auth.admin, {
      action: "admin.signout",
      targetType: "admin",
      targetId: auth.admin.uid,
      summary: `${auth.admin.email} signed out of all their sessions`,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't sign you out everywhere. Please try again.");
  }
}