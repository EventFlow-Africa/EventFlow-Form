/*
  Workspace calls. Like lib/auth-client.ts, replace the bodies with your real backend.
  Place at: lib/workspace-client.ts

  Each function should resolve on success and throw an Error with a readable
  message on failure; the UI shows that message.
*/

import type { BuilderMessage, Domain, FormDraft, FormListItem, Invitation, Sequence, TeamRole } from "./workspace-data";
import type { FormDoc } from "./form-types";
const NOT_CONNECTED = "The workspace isn't connected yet. Add your backend in lib/workspace-client.ts.";

async function request<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { error?: string } | null)?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

/** Save the display name and what the person will use forms for. */
/** Save the display name and what the person will use forms for. */
export async function completeOnboarding(input: { name: string; useCase: string }): Promise<void> {
  const res = await fetch("/api/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Couldn't save your details. Please try again.");
  }
}

/**
 * Create a draft form from a template (see lib/templates.ts for its fields) and
 * return the new form's id. The templates page then opens /dashboard/forms/{id}.
 */
export async function createFormFromTemplate(templateId: string): Promise<{ id: string }> {
  return request("/api/forms", "POST", { source: "template", templateId });
}

export async function createBlankForm(): Promise<{ id: string }> {
  return request("/api/forms", "POST", { source: "blank" });
}

export async function duplicateForm(formId: string): Promise<FormListItem> {
  return request(`/api/forms/${encodeURIComponent(formId)}/duplicate`, "POST");
}

export async function deleteForm(formId: string): Promise<void> {
  await request(`/api/forms/${encodeURIComponent(formId)}`, "DELETE");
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

export async function saveForm(form: FormDoc): Promise<{ updatedAt: string }> {
  return request(`/api/forms/${encodeURIComponent(form.id)}`, "PUT", form);
}

export async function publishForm(formId: string): Promise<{ publicUrl: string }> {
  return request(`/api/forms/${encodeURIComponent(formId)}/publish`, "POST");
}

export async function unpublishForm(formId: string): Promise<void> {
  await request(`/api/forms/${encodeURIComponent(formId)}/publish`, "DELETE");
}

export async function updateFormSlug(formId: string, slug: string): Promise<{ slug: string; publicUrl: string }> {
  return request(`/api/forms/${encodeURIComponent(formId)}/slug`, "PUT", { slug });
}

export async function deleteAllResponses(formId: string): Promise<void> {
  await request(`/api/forms/${encodeURIComponent(formId)}/responses`, "DELETE");
}