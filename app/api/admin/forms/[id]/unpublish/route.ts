import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { unpublishFormAsAdmin } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const body = await readBody(request);
    await unpublishFormAsAdmin(auth.admin, id, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't unpublish this form. Please try again.");
  }
}