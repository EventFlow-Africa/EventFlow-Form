import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { failure } from "@/lib/api-auth";
import { HttpError } from "@/lib/forms-store";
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


/** Updates the name shown in the admin area (the customer profile name is changed by /api/account). */
export async function PUT(request: Request) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const body = await readBody(request);
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    if (!name) throw new HttpError(400, "Enter a name.");
    await adminDb.collection("admins").doc(auth.admin.uid).update({ name });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't save your name. Please try again.");
  }
}