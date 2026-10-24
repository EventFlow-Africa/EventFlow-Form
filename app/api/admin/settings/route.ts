import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { updatePlatformSettings } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function PUT(request: Request) {
  const auth = await authorizeAdmin(request, "super_admin");
  if ("error" in auth) return auth.error;
  try {
    const body = await readBody(request);
    await updatePlatformSettings(auth.admin, body.settings, body.reason);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't save the settings. Please try again.");
  }
}