import { adminDb } from "./firebase-admin";
import { HttpError } from "./forms-store";
import { hasAutomations, hasCustomDomains, hasEmbedding } from "./plans";

/**
 * Server-side plan checks. The UI already hides locked features, but anyone can call an API
 * route directly, so every gated route must call one of these too.
 *
 * Always pass the WORKSPACE id (auth.workspaceId), not the person's own id: the plan belongs to the
 * workspace owner, stored at users/{workspaceId}.plan.
 */

export async function planOf(workspaceId: string): Promise<string> {
  const snap = await adminDb.collection("users").doc(workspaceId).get();
  const plan = snap.get("plan");
  return typeof plan === "string" && plan ? plan : "free";
}

/** Throws 403 unless the workspace's plan includes email sequences (Creator and up). */
export async function requireAutomations(workspaceId: string) {
  if (!hasAutomations(await planOf(workspaceId))) {
    throw new HttpError(403, "Email sequences are available on the Creator plan and above. Upgrade to use them.");
  }
}

/** Throws 403 unless the workspace's plan includes custom domains (Creator and up). */
export async function requireCustomDomains(workspaceId: string) {
  if (!hasCustomDomains(await planOf(workspaceId))) {
    throw new HttpError(403, "Custom domains are available on the Creator plan and above. Upgrade to use them.");
  }
}

/** True when the workspace's plan allows its forms to be embedded on other websites (Creator and up). */
export async function canEmbed(workspaceId: string): Promise<boolean> {
  return hasEmbedding(await planOf(workspaceId));
}

/**
 * Same check, starting from a public form link. Returns true when no form has that slug, so the
 * page can show its normal "not found" instead of an embedding message.
 */
export async function canEmbedFormSlug(slug: string): Promise<boolean> {
  const snap = await adminDb.collection("forms").where("slug", "==", slug).limit(1).get();
  if (snap.empty) return true;
  const ownerId = snap.docs[0].get("ownerId");
  if (typeof ownerId !== "string" || !ownerId) return true;
  return canEmbed(ownerId);
}