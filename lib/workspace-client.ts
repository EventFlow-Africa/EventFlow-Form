/*
  Workspace calls. Like lib/auth-client.ts, replace the bodies with your real backend.
  Place at: lib/workspace-client.ts

  Each function should resolve on success and throw an Error with a readable
  message on failure; the UI shows that message.
*/

import type { BuilderMessage, FormDraft, FormListItem, Invitation, Sequence, TeamRole } from "./workspace-data";
import type { FormDoc, MediaKind } from "./form-types";
import { toDomain, type DomainItem, type DomainView } from "./domain-types";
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

/**
 * Create a checkout session for a plan and return where to send the person to pay.
 * The plan only changes after your payment provider confirms payment (use a webhook).
 */
export async function startUpgrade(input: {
  plan: string;
  billing: "monthly" | "yearly";
}): Promise<{ checkoutUrl: string }> {
  return request("/api/billing/checkout", "POST", input);
}

/** After paying, Paystack sends the person back with a reference. This confirms it right away. */
export async function verifyPayment(reference: string): Promise<{ status: "paid" | "pending" | "failed" }> {
  return request("/api/billing/verify", "POST", { reference });
}

/* ---------- team ---------- */

/* ---------- custom domains ---------- */

/**
 * Register a hostname with your hosting provider and return it with the DNS records the
 * person must create. Validate the hostname and the plan on the server too, and reject
 * hostnames that belong to someone else or to your own app.
 */
export async function addDomain(hostname: string): Promise<DomainView> {
  const item = await request<DomainItem>("/api/domains", "POST", { host: hostname });
  return toDomain(item);
}

/** Checks the DNS records. Returns the updated domain: active once verified, otherwise pending or failed with a message. */
export async function verifyDomain(domainId: string): Promise<DomainView> {
  const item = await request<DomainItem>(`/api/domains/${encodeURIComponent(domainId)}/verify`, "POST");
  return toDomain(item);
}

export async function removeDomain(domainId: string): Promise<void> {
  await request(`/api/domains/${encodeURIComponent(domainId)}`, "DELETE");
}

/* ---------- billing ---------- */

/**
 * Schedule a switch to a cheaper plan for the end of the current billing period.
 * Return the date it takes effect. Upgrades go through startUpgrade (checkout) instead.
 */
export async function scheduleDowngrade(planId: string): Promise<{ effectiveOn: string }> {
  return request("/api/billing/downgrade", "POST", { plan: planId });
}

/** Cancel a scheduled downgrade so the current plan continues. */
export async function cancelScheduledChange(): Promise<void> {
  await request("/api/billing/downgrade", "DELETE");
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

export async function createInvitation(input: { email: string; role: TeamRole }): Promise<Invitation> {
  return request("/api/team/invitations", "POST", input);
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  await request(`/api/team/invitations/${encodeURIComponent(invitationId)}`, "DELETE");
}

export async function updateMemberRole(memberId: string, role: TeamRole): Promise<void> {
  await request(`/api/team/members/${encodeURIComponent(memberId)}`, "PUT", { role });
}

export async function removeMember(memberId: string): Promise<void> {
  await request(`/api/team/members/${encodeURIComponent(memberId)}`, "DELETE");
}

export async function acceptInvitation(token: string): Promise<{ workspaceName: string }> {
  return request("/api/team/accept", "POST", { token });
}

export async function leaveWorkspace(): Promise<void> {
  await request("/api/team/leave", "POST");
}


export async function sendBuilderMessage(input: {
  conversationId?: string;
  message: string;
  mode?: "build" | "chat";
}): Promise<{ conversationId: string; reply: BuilderMessage }> {
  const res = await fetch("/api/builder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, mode: input.mode ?? "build" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data as { conversationId: string; reply: BuilderMessage };
}

export async function createFormFromDraft(input: {
  conversationId?: string;
  draft: FormDraft;
}): Promise<{ id: string }> {
  return request("/api/forms", "POST", { source: "draft", draft: input.draft });
}

/** Clear the saved conversation and start fresh. */
export async function resetBuilder(): Promise<void> {
  await request("/api/builder", "DELETE");
}

/** Reads a screenshot, PDF or pasted text and returns a draft form, plus notes on anything not brought over. */
export async function importFormFromSource(input: {
  file?: File;
  text?: string;
  /** Link to a public form on another platform (Google Forms, Zoho Forms, Jotform and so on). */
  url?: string;
}): Promise<{ draft: FormDraft; notes: string[] }> {
  const body = new FormData();
  if (input.file) body.append("file", input.file);
  if (input.text) body.append("text", input.text);
  if (input.url) body.append("url", input.url);

  const res = await fetch("/api/forms/import", { method: "POST", body });
  const data = (await res.json().catch(() => null)) as { draft?: FormDraft; notes?: string[]; error?: string } | null;
  if (!res.ok || !data?.draft) throw new Error(data?.error ?? "Couldn't import that form. Please try again.");
  return { draft: data.draft, notes: data.notes ?? [] };
}

/**
 * Import a form the person picked from their Google account. The access token is used once on the server
 * to read that one form, and is not stored.
 */
export async function importFromGoogleForms(input: {
  accessToken: string;
  fileId: string;
}): Promise<{ draft: FormDraft; notes: string[] }> {
  return request("/api/forms/import/google", "POST", input);
}

/** Upload a design image (already shrunk by prepareMedia). Returns where it's shown from. */
export async function uploadFormMedia(formId: string, kind: MediaKind, file: Blob): Promise<{ url: string }> {
  const body = new FormData();
  body.append("file", file, kind);
  const res = await fetch(`/api/forms/${encodeURIComponent(formId)}/media/${kind}`, { method: "PUT", body });
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !data?.url) throw new Error(data?.error ?? "Couldn't upload the image. Please try again.");
  return { url: data.url };
}

export async function removeFormMedia(formId: string, kind: MediaKind): Promise<void> {
  await request(`/api/forms/${encodeURIComponent(formId)}/media/${kind}`, "DELETE");
}

export async function saveSequence(formId: string, sequence: Sequence): Promise<void> {
  await request("/api/automations", "PUT", { ...sequence, formId });
}

export async function setSequenceActive(formId: string, active: boolean): Promise<void> {
  await request("/api/automations/active", "PUT", { formId, active });
}