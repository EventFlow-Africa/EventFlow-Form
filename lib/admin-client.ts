// Browser-side helpers for the admin API. Same pattern as lib/workspace-client.ts.
import type { AdminRole, DurationId, PlanId, PlatformSettings } from "@/components/admin/types";

async function request<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as ({ error?: string } & T) | null;
  if (res.status === 401) {
    window.location.href = "/admin/login?reauth=1";
    throw new Error("Please sign in again.");
  }
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export const changeUserPlan = (uid: string, planId: PlanId, duration: DurationId, reason: string) =>
  request(`/api/admin/users/${uid}/plan`, "PUT", { planId, duration, reason });
export const suspendUser = (uid: string, reason: string) =>
  request(`/api/admin/users/${uid}/suspend`, "POST", { reason });
export const restoreUser = (uid: string, reason: string) =>
  request(`/api/admin/users/${uid}/restore`, "POST", { reason });
export const signOutUser = (uid: string, reason: string) =>
  request(`/api/admin/users/${uid}/signout`, "POST", { reason });


export const inviteAdmin = (email: string, role: AdminRole) =>
  request<{ link: string; emailed: boolean }>("/api/admin/admins/invite", "POST", { email, role });
export const resendInvite = (id: string) =>
  request<{ link: string; emailed: boolean }>(`/api/admin/admins/invites/${id}/resend`, "POST", {});
export const revokeInvite = (id: string) => request(`/api/admin/admins/invites/${id}`, "DELETE");
export const setAdminRole = (uid: string, role: AdminRole, reason: string) =>
  request(`/api/admin/admins/${uid}`, "PUT", { role, reason });
export const setAdminStatus = (uid: string, status: "active" | "disabled", reason: string) =>
  request(`/api/admin/admins/${uid}`, "PUT", { status, reason });
export const removeAdmin = (uid: string, reason: string) =>
  request(`/api/admin/admins/${uid}`, "DELETE", { reason });

/** Accepting is done by someone who isn't an admin yet, so a 401 sends them back to sign in, then back here. */
export async function acceptInvite(token: string): Promise<void> {
  const res = await fetch("/api/admin/admins/accept", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (res.status === 401) {
    window.location.href = `/admin/login?next=${encodeURIComponent(`/admin/accept?token=${token}`)}`;
    throw new Error("Please sign in again.");
  }
  if (!res.ok) throw new Error(data?.error ?? "This invitation can't be used.");
}


export const unpublishForm = (id: string, reason: string) =>
  request(`/api/admin/forms/${id}/unpublish`, "POST", { reason });
export const deleteForm = (id: string, reason: string) =>
  request(`/api/admin/forms/${id}`, "DELETE", { reason });


export const saveAdminName = (name: string) => request("/api/admin/me", "PUT", { name });
export const signOutAllMine = () => request("/api/admin/me/signout-all", "POST", {});
export const savePlatformSettings = (settings: PlatformSettings, reason: string) =>
  request("/api/admin/settings", "PUT", { settings, reason });