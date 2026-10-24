import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { addDomainFor, listDomains } from "@/lib/domains";

/** The workspace's domains and limits. Owners and admins only. */
export async function GET(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json(await listDomains(auth.workspaceId), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, "Couldn't load your domains. Please try again.");
  }
}

/** Add a domain: { host: "forms.yourbrand.com" }. Checks the plan and the limit on the server. */
export async function POST(request: Request) {
  const auth = await authorize(request, "admin");
  if ("error" in auth) return auth.error;

  let body: { host?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof body.host !== "string" || body.host.length > 300) {
    return NextResponse.json({ error: "Enter your domain, for example forms.yourbrand.com." }, { status: 400 });
  }

  try {
    return NextResponse.json(await addDomainFor(auth.workspaceId, body.host), { status: 201 });
  } catch (err) {
    return failure(err, "Couldn't add that domain. Please try again.");
  }
}