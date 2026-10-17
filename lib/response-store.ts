/**
 * Temporary storage for form responses (this browser's localStorage).
 * Replace the insides with API calls when the backend exists; keep the function names.
 */
export type Answer = string | string[];

export type FormResponse = {
  id: string;
  formId: string;
  submittedAt: string; // ISO
  /** When this person was checked in at the event, if they were. */
  checkedInAt?: string | null;
  answers: Record<string, Answer>; // keyed by field id
};

const key = (formId: string) => `ef-responses:v1:${formId}`;
const rid = () => Math.random().toString(36).slice(2, 10);

export const answerText = (a: Answer | undefined) => (Array.isArray(a) ? a.join(", ") : (a ?? ""));

function read(formId: string): FormResponse[] {
  try {
    const raw = localStorage.getItem(key(formId));
    return raw ? (JSON.parse(raw) as FormResponse[]) : [];
  } catch {
    return [];
  }
}

/** Newest first. */
export function listResponses(formId: string): FormResponse[] {
  if (typeof window === "undefined") return [];
  return read(formId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/** Throws if the response could not be stored, so the form can show an error. */
export function addResponse(formId: string, answers: Record<string, Answer>): FormResponse {
  const response: FormResponse = { id: rid(), formId, submittedAt: new Date().toISOString(), answers };
  localStorage.setItem(key(formId), JSON.stringify([...read(formId), response]));
  return response;
}

export function setCheckedIn(formId: string, id: string, on: boolean) {
  try {
    const next = read(formId).map((r) => (r.id === id ? { ...r, checkedInAt: on ? new Date().toISOString() : null } : r));
    localStorage.setItem(key(formId), JSON.stringify(next));
  } catch {}
}

export function deleteResponse(formId: string, id: string) {
  try {
    localStorage.setItem(key(formId), JSON.stringify(read(formId).filter((r) => r.id !== id)));
  } catch {}
}

export function deleteAllResponses(formId: string) {
  try {
    localStorage.removeItem(key(formId));
  } catch {}
}