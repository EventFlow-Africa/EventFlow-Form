import { redirect } from "next/navigation";
import { getPlan } from "./plans";
import { getSession } from "./session";
import { getUserProfile } from "./user-profile";

export type WorkspaceUser = {
  name: string;
  email: string;
  image: string | null;
  /** Display name, e.g. "Creator" */
  plan: string;
  /** e.g. "creator" */
  planId: string;
  formsUsed: number;
  formsLimit: number;
  responses: number;
};

/**
 * The signed-in person, for server pages and the sidebar. Sends signed-out visitors to /login
 * and people who haven't finished onboarding to /onboarding, so any page that calls it is protected.
 */
export async function getWorkspaceUser(): Promise<WorkspaceUser> {
  const session = await getSession();
  if (!session) redirect("/login");

  const profile = await getUserProfile(session.uid);
  if (!profile?.onboarded) redirect("/onboarding");

  const planId = getPlan(profile.plan) ? profile.plan : "free";
  const plan = getPlan(planId)!;

  return {
    name: profile.name || session.email.split("@")[0] || "there",
    email: profile.email || session.email,
    image: session.picture ?? null,
    plan: plan.name,
    planId,
    formsUsed: 0, // TODO: count this workspace's forms once forms are stored in Firestore
    formsLimit: plan.limits.forms,
    responses: 0, // TODO: total responses once forms are stored
  };
}