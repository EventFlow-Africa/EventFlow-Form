import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { FormLimitError, duplicateOwnedForm } from "@/lib/forms-store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  const { id } = await params;
  try {
    const copy = await duplicateOwnedForm(auth.workspaceId, id);
    if (!copy) return NextResponse.json({ error: "That form wasn't found." }, { status: 404 });
    return NextResponse.json(copy);
  } catch (err) {
    if (err instanceof FormLimitError) return NextResponse.json({ error: err.message }, { status: 403 });
    console.error("[forms] couldn't duplicate:", err);
    return NextResponse.json({ error: "Couldn't duplicate the form. Please try again." }, { status: 500 });
  }
}