import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { FILE_ID_RE, TOKEN_RE, fetchGoogleForm, googleFormToDraft } from "@/lib/import-google";
import { checkLinkImportLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 10_000) {
    return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  }

  let body: { accessToken?: unknown; fileId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
  const fileId = typeof body.fileId === "string" ? body.fileId : "";
  if (!TOKEN_RE.test(accessToken) || !FILE_ID_RE.test(fileId)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const retryAfter = await checkLinkImportLimit(auth.userId);
    if (retryAfter > 0) {
      return NextResponse.json(
        { error: "You're importing too quickly. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    // The person's Google token is used for this one request only. It is never saved or logged.
    const form = await fetchGoogleForm(accessToken, fileId);
    return NextResponse.json(googleFormToDraft(form));
  } catch (err) {
    return failure(err, "Couldn't import that form from Google. Please try again.");
  }
}