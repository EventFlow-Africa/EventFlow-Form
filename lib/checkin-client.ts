/* Browser side of the "Send to Check-in" feature. Talks only to our own routes; the key never comes back from them. */

export type CheckinNotice = { code: string; message: string; at: string };
export type CheckinMapping = { nameFieldId: string; emailFieldId: string; phoneFieldId: string };
export type CheckinSettings = {
  enabled: boolean;
  address: string;
  hasKey: boolean;
  /** Like efk_••••a1b2. The real key is never sent to the browser. */
  keyMasked: string;
  mapping: CheckinMapping;
  attention: CheckinNotice | null;
  warning: CheckinNotice | null;
};
export type CheckinDelivery = {
  responseId: string;
  status: "sent" | "duplicate" | "retrying" | "failed";
  reason: string;
  attempts: number;
  code: string;
  ticketUrl: string;
  registrationStatus: string;
  updatedAt: string;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

const base = (formId: string) => `/api/forms/${encodeURIComponent(formId)}/checkin`;

export const fetchCheckinSettings = (formId: string) => call<{ settings: CheckinSettings }>(base(formId)).then((d) => d.settings);

export const saveCheckinSettings = (
  formId: string,
  input: { enabled: boolean; address: string; key?: string; mapping: CheckinMapping },
) => call<{ settings: CheckinSettings }>(base(formId), { method: "PUT", body: JSON.stringify(input) }).then((d) => d.settings);

export const sendCheckinTest = (formId: string) =>
  call<{ ok: boolean; message: string; code: string; ticketUrl: string; settings: CheckinSettings }>(`${base(formId)}/test`, { method: "POST", body: "{}" });

export const fetchCheckinDeliveries = (formId: string) =>
  call<{ enabled: boolean; items: CheckinDelivery[] }>(`${base(formId)}/deliveries`);

export const resendCheckin = (formId: string, responseId: string) =>
  call<{ status: CheckinDelivery["status"]; delivery: CheckinDelivery | null }>(`${base(formId)}/resend`, {
    method: "POST",
    body: JSON.stringify({ responseId }),
  });