/*
  Workspace calls. Like lib/auth-client.ts, replace the bodies with your real backend.
  Place at: lib/workspace-client.ts

  Each function should resolve on success and throw an Error with a readable
  message on failure; the UI shows that message.
*/

import type { BuilderMessage, Domain, FormDraft, FormListItem, Invitation, Sequence, TeamRole } from "./workspace-data";
import type { FormDoc } from "./form-types";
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

/* ---------- billing ---------- */

/**
 * Schedule a switch to a cheaper plan for the end of the current billing period.
 * Return the date it takes effect. Upgrades go through startUpgrade (checkout) instead.
 */
export async function scheduleDowngrade(_planId: string): Promise<{ effectiveOn: string }> {
  throw new Error(NOT_CONNECTED);
}

/** Cancel a scheduled downgrade so the current plan continues. */
export async function cancelScheduledChange(): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/* ---------- forms ---------- */

/** Copy a form (as a draft) and return the new one. Enforce the plan's form limit on the server. */
export async function duplicateForm(_formId: string): Promise<FormListItem> {
  throw new Error(NOT_CONNECTED);
}

/** Permanently delete a form and its responses. */
export async function deleteForm(_formId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/** Create an empty draft form (no fields yet) and return its id. Enforce the plan's form limit on the server. */
export async function createBlankForm(): Promise<{ id: string }> {
  throw new Error(NOT_CONNECTED);
}

/* ---------- AI form builder ---------- */

/**
 * Send one message to the form-building AI and return its reply. Keep the conversation saved
 * on the server, return the same conversationId on later calls, and attach a `draft` to the
 * reply whenever the form changes. Keep your AI provider key on the server, never in the browser.
 */
export async function sendBuilderMessage(_input: {
  conversationId?: string;
  message: string;
}): Promise<{ conversationId: string; reply: BuilderMessage }> {
  throw new Error(NOT_CONNECTED);
}

/** Turn a draft into a real form (as a draft) and return its id. Enforce the plan's form limit. */
export async function createFormFromDraft(_input: {
  conversationId?: string;
  draft: FormDraft;
}): Promise<{ id: string }> {
  throw new Error(NOT_CONNECTED);
}

/* ---------- form editor ---------- */

/**
 * Autosave. Called often, so keep it quick. The server must ignore status, slug and publicUrl
 * here (they have their own calls), and must reject branding, redirect or confirmation-email
 * settings the workspace's plan doesn't include.
 */
export async function saveForm(_form: FormDoc): Promise<{ updatedAt: string }> {
  throw new Error(NOT_CONNECTED);
}

/** Make the form live. Return its public link. */
export async function publishForm(_formId: string): Promise<{ publicUrl: string }> {
  throw new Error(NOT_CONNECTED);
}

/** Stop accepting responses (back to draft). */
export async function unpublishForm(_formId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/** Change the public link. Must be unique; throw a readable error such as "That link is taken." */
export async function updateFormSlug(_formId: string, _slug: string): Promise<{ slug: string; publicUrl: string }> {
  throw new Error(NOT_CONNECTED);
}

export async function deleteAllResponses(_formId: string): Promise<void> {
  throw new Error(NOT_CONNECTED);
}