import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { verifyDomainFor } from "@/lib/domains";

/** "Check DNS": looks at the domain again and returns its new status. */
export async function POST(request: Request, { params }: { params: Promise<{ host: string }> }) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json(await verifyDomainFor(auth.workspaceId, decodeURIComponent((await params).host)));
  } catch (err) {
    return failure(err, "Couldn't check that domain. Please try again.");
  }
}