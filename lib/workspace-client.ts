/*
  Workspace calls. Like lib/auth-client.ts, replace the bodies with your real backend.
  Place at: lib/workspace-client.ts

  Each function should resolve on success and throw an Error with a readable
  message on failure; the UI shows that message.
*/

import type { Domain, Invitation, Sequence, TeamRole } from "./workspace-data";

const NOT_CONNECTED = "The workspace isn't connected yet. Add your backend in lib/workspace-client.ts.";

/** Save the display name and what the person will use forms for. */
export async function completeOnboarding(_input: { name: string; useCase: string }): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Create a draft form from a template (see lib/templates.ts for its fields) and
 * return the new form's id. The templates page then opens /dashboard/forms/{id}.
 */
export async function createFormFromTemplate(_templateId: string): Promise<{ id: string }> {
  throw new Error(NOT_CONNECTED);
}

/** Save the follow-up email sequence for the workspace. */
export async function saveSequence(_sequence: Sequence): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/** Turn the saved sequence on or off. */
export async function setSequenceActive(_active: boolean): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Create a checkout session for a plan and return where to send the person to pay.
 * The plan only changes after your payment provider confirms payment (use a webhook).
 */
export async function startUpgrade(_input: {
  plan: string;
  billing: "monthly" | "yearly";
}): Promise<{ checkoutUrl: string }> {
  throw new Error(NOT_CONNECTED);
}

/* ---------- team ---------- */

/**
 * Create an invitation for an email address. It should expire after seven days, only
 * be usable by that email, and count toward the seat limit. Enforce the seat limit
 * and the owner/admin check on the server too, not just in the UI.
 */
export async function createInvitation(_input: { email: string; role: TeamRole }): Promise<Invitation> {
  throw new Error(NOT_CONNECTED);
}

export async function revokeInvitation(_invitationId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function updateMemberRole(_memberId: string, _role: TeamRole): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

export async function removeMember(_memberId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Join a workspace with an invitation token. Should check the token is unexpired and
 * that it matches the signed-in person's email. Return a readable error otherwise.
 */
export async function acceptInvitation(_token: string): Promise<{ workspaceName: string }> {
  throw new Error(NOT_CONNECTED);
}

/* ---------- custom domains ---------- */

/**
 * Register a hostname with your hosting provider and return it with the DNS records the
 * person must create. Validate the hostname and the plan on the server too, and reject
 * hostnames that belong to someone else or to your own app.
 */
export async function addDomain(_hostname: string): Promise<Domain> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Ask your hosting provider to check the DNS records. Return the updated domain:
 * "active" once verified and HTTPS is issued, otherwise "pending" or "failed" with a
 * readable `error`.
 */
export async function verifyDomain(_domainId: string): Promise<Domain> {
  throw new Error(NOT_CONNECTED);
}

export async function removeDomain(_domainId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}