import { redirect } from "next/navigation";
import { getFormTotals } from "./forms-store";
import { getPlan } from "./plans";
import { getSession } from "./session";
import { getUserProfile } from "./user-profile";
import { isEmailVerified } from "./verification";
import { getWorkspaceContext, type Role } from "./workspace";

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
  /** The person's role in the workspace they're working in */
  role: Role;
};

/**
 * The signed-in person, for server pages and the sidebar. Sends signed-out visitors to /login,
 * people who haven't confirmed their email to /verify-email, and people who haven't finished
 * onboarding to /onboarding, so any page that calls it is protected.
 */
export async function getWorkspaceUser(): Promise<WorkspaceUser> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  if (!(await isEmailVerified(ctx.userId))) redirect("/verify-email");

  const profile = await getUserProfile(ctx.userId);
  if (!profile?.onboarded) redirect("/onboarding");

  const [wsProfile, totals, session] = await Promise.all([
    ctx.workspaceId === ctx.userId ? Promise.resolve(profile) : getUserProfile(ctx.workspaceId),
    getFormTotals(ctx.workspaceId),
    getSession(),
  ]);

  const planId = getPlan(wsProfile?.plan ?? "free") ? (wsProfile?.plan ?? "free") : "free";
  const plan = getPlan(planId)!;

  return {
    name: profile.name || ctx.email.split("@")[0] || "there",
    email: profile.email || ctx.email,
    image: profile.photoVersion ? `/api/account/photo/${profile.photoVersion}` : (session?.picture ?? null),
    plan: plan.name,
    planId,
    formsUsed: totals.forms,
    formsLimit: plan.limits.forms,
    responses: totals.responses,
    role: ctx.role,
  };
}