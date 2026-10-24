import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin";
import { resendAdminInvite } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { id } = await params;
    const base = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, "");
    return NextResponse.json(await resendAdminInvite(auth.admin, id, base));
  } catch (err) {
    return failure(err, "Couldn't resend the invitation. Please try again.");
  }
}