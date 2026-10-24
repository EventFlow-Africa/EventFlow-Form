import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authorizeAdmin } from "@/lib/admin";
import { adminDb } from "@/lib/firebase-admin";

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;

  await adminDb
    .collection("admins")
    .doc(auth.admin.uid)
    .update({ lastSeenAt: FieldValue.serverTimestamp() })
    .catch(() => {});

  return NextResponse.json({ ok: true, role: auth.admin.role });
}