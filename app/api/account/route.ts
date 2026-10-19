import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { adminAuth, adminDb } from "@/lib/firebase-admin";

/** Save the display name. */
export async function PUT(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;

  let body: { name?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80) {
    return NextResponse.json({ error: "Enter a name between 1 and 80 characters." }, { status: 400 });
  }

  try {
    await adminDb.collection("users").doc(auth.userId).set({ name }, { merge: true });
    // Keep the sign-in profile name in step (not critical if it fails).
    await adminAuth.updateUser(auth.userId, { displayName: name }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[account] couldn't save:", err);
    return NextResponse.json({ error: "Couldn't save your profile. Please try again." }, { status: 500 });
  }
}