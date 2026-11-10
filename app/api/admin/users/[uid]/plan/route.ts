import { NextResponse } from "next/server";
import { authorizeAdmin, readBody } from "@/lib/admin";
import { changeUserPlan } from "@/lib/admin-store";
import { failure } from "@/lib/api-auth";

export async function PUT(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const { uid } = await params;
    const body = await readBody(request);
    return NextResponse.json(await changeUserPlan(auth.admin, uid, body.planId, body.duration, body.reason));
  } catch (err) {
    return failure(err, "Couldn't change the plan. Please try again.");
  }
}