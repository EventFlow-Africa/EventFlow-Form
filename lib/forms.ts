export type FormStatus = "draft" | "published";

export type FormSummary = {
  id: string;
  name: string;
  category: string;
  status: FormStatus;
  responses: number;
  responsesLast7: number;
  updatedAt: string; // ISO date
};

/** Sample data so the list has something in it before the backend exists. */
export const MOCK_FORMS: FormSummary[] = [
  { id: "f1", name: "Event Registration", category: "Event registration", status: "draft", responses: 0, responsesLast7: 0, updatedAt: "2026-10-15" },
  { id: "f2", name: "Future Leaders Submit", category: "Application", status: "draft", responses: 0, responsesLast7: 0, updatedAt: "2026-10-15" },
  { id: "f3", name: "Application Form", category: "Application", status: "draft", responses: 0, responsesLast7: 0, updatedAt: "2026-10-14" },
  { id: "f4", name: "Get in Touch", category: "Lead generation", status: "draft", responses: 0, responsesLast7: 0, updatedAt: "2026-10-13" },
  { id: "f5", name: "Leadership conference registration", category: "Event registration", status: "published", responses: 1, responsesLast7: 1, updatedAt: "2026-10-13" },
  { id: "f6", name: "Product Launch Waitlist", category: "Waitlist", status: "draft", responses: 0, responsesLast7: 0, updatedAt: "2026-10-12" },
  { id: "f7", name: "Event Volunteers Application", category: "Application", status: "published", responses: 73, responsesLast7: 12, updatedAt: "2026-10-11" },
  { id: "f8", name: "Future Leaders Conference 2026", category: "Event registration", status: "published", responses: 128, responsesLast7: 30, updatedAt: "2026-10-10" },
  { id: "f9", name: "Marketing Consultation Request", category: "Lead generation", status: "published", responses: 46, responsesLast7: 4, updatedAt: "2026-10-07" },
];

export function formatDate(iso: string) {
  // Fixed to UTC so server and browser render the same text.
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}