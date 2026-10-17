/** Shared by the API route and the AI builder UI. No runtime dependencies. */

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "url",
  "date",
  "single_choice",
  "multiple_choice",
  "dropdown",
  "yes_no",
] as const;

export const CATEGORIES = [
  "Event registration",
  "Lead generation",
  "Application",
  "Waitlist",
  "Feedback",
  "General",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];
export type Category = (typeof CATEGORIES)[number];

export type GeneratedField = {
  label: string;
  type: FieldType;
  required: boolean;
  helperText: string;
  options: string[];
};

export type GeneratedForm = {
  name: string;
  description: string;
  category: Category;
  fields: GeneratedField[];
  afterSubmit: {
    mode: "message" | "redirect";
    heading: string;
    message: string;
    redirectUrl: string;
  };
};

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: "Short text",
  long_text: "Long text",
  email: "Email",
  phone: "Phone",
  number: "Number",
  url: "Website URL",
  date: "Date",
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  dropdown: "Dropdown",
  yes_no: "Yes / No",
};

export const CHOICE_TYPES: FieldType[] = ["single_choice", "multiple_choice", "dropdown"];

export const EXAMPLE_PROMPT =
  "Create a registration form for my business conference. Collect each attendee's full name, email, phone number, company, job title and attendance preference. Ask whether they have any dietary requirements. After submission, show a thank-you message and redirect them to our event website.";

export const SUGGESTIONS = [
  "Create an event registration form",
  "Build a lead-generation form",
  "Create an application form",
  "Collect customer feedback",
  "Build a waitlist",
  "Create a sponsorship enquiry form",
];