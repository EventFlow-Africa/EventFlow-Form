import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { HttpError, setFormSlug } from "@/lib/forms-store";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  let body: { slug?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";

  try {
    return NextResponse.json(await setFormSlug(auth.workspaceId, (await params).id, slug));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[forms] slug failed:", err);
    return NextResponse.json({ error: "Couldn't update the link. Please try again." }, { status: 500 });
  }
}