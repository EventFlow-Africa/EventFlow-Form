import { NextResponse } from "next/server";
import { HttpError } from "./forms-store";
import { getSession } from "./session";
import { isEmailVerified } from "./verification";
import { resolveWorkspace, roleAtLeast, type Role } from "./workspace";

export type Authorized = { userId: string; workspaceId: string; role: Role };

/** For API routes: same-site requests from a signed-in person with at least the given role. */
export async function authorize(
  request: Request,
  min: Role = "viewer",
): Promise<Authorized | { error: NextResponse }> {
  const origin = request.headers.get("origin");
  if (origin) {
    let sameSite = false;
    try {
      sameSite = new URL(origin).host === request.headers.get("host");
    } catch {
      /* bad origin header */
    }
    if (!sameSite) return { error: NextResponse.json({ error: "Request not allowed." }, { status: 403 }) };
  }

  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };

  // Email-and-password accounts must confirm their email first. Enforced here, so it can't be skipped
  // by calling the API directly. (/api/auth/* and the public routes don't use this function.)
  if (!(await isEmailVerified(session.uid))) {
    return { error: NextResponse.json({ error: "Please confirm your email first." }, { status: 403 }) };
  }

  const { workspaceId, role } = await resolveWorkspace(session.uid);
  if (!roleAtLeast(role, min)) {
    return { error: NextResponse.json({ error: "You don't have permission to do that." }, { status: 403 }) };
  }
  return { userId: session.uid, workspaceId, role };
}

/** One place to turn a thrown error into a response. */
export function failure(err: unknown, fallback: string) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[api]", err);
  return NextResponse.json({ error: fallback }, { status: 500 });
}