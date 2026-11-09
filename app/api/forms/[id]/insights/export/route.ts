import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { answerPage } from "@/lib/ai-export";
import { HttpError, getOwnedForm } from "@/lib/forms-store";
import { getUserProfile } from "@/lib/user-profile";

// No `export const runtime / dynamic` here: cacheComponents is enabled.

/** PDF export of an AI answer. Builder plan and above. Returns the printable page; the browser saves it as a PDF. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "viewer");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 40_000) {
    return NextResponse.json({ error: "That answer is too long to export." }, { status: 413 });
  }
  let body: { question?: unknown; answer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 1000) : "";
  const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 12000) : "";
  if (!answer) return NextResponse.json({ error: "There's nothing to export." }, { status: 400 });

  try {
    const { id } = await params;
    const [owner, snap] = await Promise.all([getUserProfile(auth.workspaceId), getOwnedForm(auth.workspaceId, id)]);
    if (!snap) throw new HttpError(404, "That form wasn't found.");

    // Enforced here, not only in the screen: Free can't download.
    if ((owner?.plan ?? "free") === "free") {
      throw new HttpError(403, "PDF export is on the Builder plan and above. Upgrade to download your AI answers.");
    }

    const html = answerPage({ formTitle: String(snap.get("title") ?? ""), question, answer });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, "Couldn't create the PDF. Please try again.");
  }
}