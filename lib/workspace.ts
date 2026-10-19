import { cache } from "react";
import { connection } from "next/server";
import { adminDb } from "./firebase-admin";
import { getSession } from "./session";

export type Role = "owner" | "admin" | "editor" | "viewer";

const RANK: Record<Role, number> = { viewer: 0, editor: 1, admin: 2, owner: 3 };
export const roleAtLeast = (role: Role, min: Role) => RANK[role] >= RANK[min];

export type WorkspaceContext = { userId: string; email: string; workspaceId: string; role: Role };

/** Which workspace this person is working in, and their role there. On their own, it's their own. */
export async function resolveWorkspace(userId: string): Promise<{ workspaceId: string; role: Role }> {
  await connection();
  const snap = await adminDb.collection("users").doc(userId).get();
  const workspaceId = snap.get("workspaceId");
  const role = snap.get("role");

  if (
    typeof workspaceId === "string" &&
    workspaceId &&
    workspaceId !== userId &&
    (role === "admin" || role === "editor" || role === "viewer")
  ) {
    const owner = await adminDb.collection("users").doc(workspaceId).get();
    if (owner.exists) return { workspaceId, role };
  }
  return { workspaceId: userId, role: "owner" };
}

/** For server pages. Null when signed out. */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext | null> => {
  const session = await getSession();
  if (!session) return null;
  const { workspaceId, role } = await resolveWorkspace(session.uid);
  return { userId: session.uid, email: session.email, workspaceId, role };
});