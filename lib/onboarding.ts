export type UseCase = { label: string; category?: string };

/** Each answer maps to a template category so the workspace can suggest the right templates. */
export const USE_CASES: UseCase[] = [
  { label: "Event registration", category: "Events" },
  { label: "Lead generation", category: "Leads" },
  { label: "Application", category: "Applications" },
  { label: "Survey / feedback", category: "Surveys" },
  { label: "Contact / enquiry", category: "Business" },
  { label: "Waitlist", category: "Product launches" },
  { label: "General" },
];

export const USE_CASE_LABELS = USE_CASES.map((u) => u.label);