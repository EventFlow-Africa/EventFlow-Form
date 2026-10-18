/*
  Who is signed in, and their plan usage, for the sidebar and greeting.
  Place at: lib/workspace-session.ts

  Server-side helper. Replace the body with a real session + database lookup.
  Until then the workspace shows these placeholder values.
*/

export type WorkspaceUser = {
  name: string;
  plan: string;
  formsUsed: number;
  formsLimit: number;
  responses: number;
};

export async function getWorkspaceUser(): Promise<WorkspaceUser> {
  // TODO: read the session, redirect("/login") when signed out, and load real numbers.
  return { name: "Guest", plan: "Free", formsUsed: 0, formsLimit: 2, responses: 0 };
}