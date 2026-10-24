import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { removeDomainFor } from "@/lib/domains";

/** Remove a domain (also from the hosting project). Allowed on any plan, so a downgraded workspace can tidy up. */
export async function DELETE(request: Request, { params }: { params: Promise<{ host: string }> }) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    await removeDomainFor(auth.workspaceId, decodeURIComponent((await params).host));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't remove that domain. Please try again.");
  }
}