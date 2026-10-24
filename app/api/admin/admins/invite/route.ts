import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { inviteAdmin } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const body = await readBody(request);
    const base = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, "");
    return NextResponse.json(await inviteAdmin(auth.admin, body.email, body.role, base));
  } catch (err) {
    return failure(err, "Couldn't create the invitation. Please try again.");
  }
}