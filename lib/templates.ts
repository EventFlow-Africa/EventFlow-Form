export type FormTemplate = {
  id: string;
  name: string;
  description: string;
  /** Starter questions. The editor will use these when a form is created from the template. */
  fields: string[];
};

export const TEMPLATES: FormTemplate[] = [
  {
    id: "event-registration",
    name: "Event registration",
    description: "Attendee details, ticket type and attendance mode.",
    fields: ["Full name", "Email address", "Phone number", "Ticket type", "How will you attend?", "Dietary requirements"],
  },
  {
    id: "lead-capture",
    name: "Lead capture",
    description: "Short, high-converting contact capture.",
    fields: ["Full name", "Email address", "Phone number", "How can we help?"],
  },
  {
    id: "contact-enquiry",
    name: "Contact / enquiry",
    description: "General questions and customer enquiries.",
    fields: ["Full name", "Email address", "Subject", "Message"],
  },
  {
    id: "application",
    name: "Application form",
    description: "Volunteers, team members or programme applicants.",
    fields: ["Full name", "Email address", "Phone number", "Location", "Role you're applying for", "Relevant experience", "Why do you want to join?"],
  },
  {
    id: "survey-feedback",
    name: "Survey / feedback",
    description: "Gather opinions after an event or purchase.",
    fields: ["Overall rating", "What went well?", "What could be better?", "Would you recommend us?", "Email address (optional)"],
  },
  {
    id: "waitlist",
    name: "Waitlist",
    description: "Early access sign-ups for launches.",
    fields: ["Full name", "Email address", "What interests you most?"],
  },
];