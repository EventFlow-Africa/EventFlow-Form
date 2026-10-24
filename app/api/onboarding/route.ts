import { NextResponse, after } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { USE_CASE_LABELS } from "@/lib/onboarding";
import { getSession } from "@/lib/session";
import { sendTransactional } from "@/lib/transactional";
import { isEmailVerified } from "@/lib/verification";

export async function POST(request: Request) {
  // Only accept requests that come from our own site.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return NextResponse.json({ error: "Request not allowed." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  // This route doesn't use authorize(), so it checks the confirmed email itself.
  if (!(await isEmailVerified(session.uid))) {
    return NextResponse.json({ error: "Please confirm your email first." }, { status: 403 });
  }

  let body: { name?: unknown; useCase?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const useCase = typeof body.useCase === "string" ? body.useCase : "";
  if (!name || name.length > 80) {
    return NextResponse.json({ error: "Enter a name between 1 and 80 characters." }, { status: 400 });
  }
  if (!USE_CASE_LABELS.includes(useCase)) {
    return NextResponse.json({ error: "Choose what you'll use forms for." }, { status: 400 });
  }

  try {
    await adminDb
      .collection("users")
      .doc(session.uid)
      .set({ name, useCase, onboarded: true, onboardedAt: FieldValue.serverTimestamp() }, { merge: true });
    // Keep the sign-in profile name in step (not critical if it fails).
    await adminAuth.updateUser(session.uid, { displayName: name }).catch(() => {});

    // Welcome email. The dedupe key means it goes out once, even if this form is submitted twice.
    // Never lets an email problem fail onboarding.
    if (session.email) {
      after(() =>
        sendTransactional({ template: "welcome", to: session.email, data: { name }, dedupeKey: `welcome:${session.uid}` }).catch((e) =>
          console.error("[email] welcome failed:", e),
        ),
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[onboarding] couldn't save:", err);
    return NextResponse.json({ error: "Couldn't save your details. Please try again." }, { status: 500 });
  }
}