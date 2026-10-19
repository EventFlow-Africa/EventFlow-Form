import { NextResponse } from "next/server";
import { getSession } from "./session";

/** For API routes: same-site requests from a signed-in person only. */
export async function authorize(request: Request): Promise<{ uid: string } | { error: NextResponse }> {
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
  return { uid: session.uid };
}