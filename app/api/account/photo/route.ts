import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authorize } from "@/lib/api-auth";
import { adminDb } from "@/lib/firebase-admin";
import { getSession } from "@/lib/session";

const MAX_BYTES = 100_000;
const PREFIX = "data:image/jpeg;base64,";

export async function PUT(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 200_000) {
    return NextResponse.json({ error: "That image is too large." }, { status: 413 });
  }

  let body: { photo?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const photo = typeof body.photo === "string" ? body.photo : "";
  if (!photo.startsWith(PREFIX)) {
    return NextResponse.json({ error: "That image couldn't be used. Try a different one." }, { status: 400 });
  }

  const bytes = Buffer.from(photo.slice(PREFIX.length), "base64");
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg || bytes.length > MAX_BYTES) {
    return NextResponse.json({ error: "That image couldn't be used. Try a different one." }, { status: 400 });
  }

  try {
    const version = Date.now();
    await adminDb.collection("user_photos").doc(auth.userId).set({ data: bytes, updatedAt: FieldValue.serverTimestamp() });
    await adminDb.collection("users").doc(auth.userId).set({ photoVersion: version }, { merge: true });
    return NextResponse.json({ url: `/api/account/photo/${version}` });
  } catch (err) {
    console.error("[account] couldn't save photo:", err);
    return NextResponse.json({ error: "Couldn't save your photo. Please try again." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return auth.error;

  try {
    await adminDb.collection("user_photos").doc(auth.userId).delete();
    await adminDb.collection("users").doc(auth.userId).set({ photoVersion: FieldValue.delete() }, { merge: true });
    const session = await getSession();
    // Without a custom photo, people who signed in with Google go back to their Google photo.
    return NextResponse.json({ url: session?.picture ?? null });
  } catch (err) {
    console.error("[account] couldn't remove photo:", err);
    return NextResponse.json({ error: "Couldn't remove your photo. Please try again." }, { status: 500 });
  }
}