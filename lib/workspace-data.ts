/*
  Data helpers for the workspace pages.
  Place at: lib/workspace-data.ts

  Server-side helpers. Replace the bodies with real queries.
  Until then the pages render their empty states.
*/
import type { TField } from "./templates";
import { redirect } from "next/navigation";
import { getSession } from "./session";
import { listFormItems } from "./forms-store";
import type { FormDoc, FormResponse } from "./form-types";
import { getFormForEditor } from "./forms-store";
import { getUserProfile } from "./user-profile";
export type FormStatus = "draft" | "published";

export type RecentForm = {
  id: string;
  title: string;
  status: FormStatus;
  responses: number;
  /** ISO date string */
  updatedAt: string;
};

export type WorkspaceOverview = {
  stats: { forms: number; totalResponses: number; responsesThisWeek: number };
  /** Newest first. The page shows whatever you return, so limit it (e.g. 5) in the query. */
  recentForms: RecentForm[];
  plan: {
    name: string;
    formsUsed: number;
    formsLimit: number;
    submissionsUsed: number;
    submissionsLimit: number;
  };
};

export async function getOverview(): Promise<WorkspaceOverview> {
  // TODO: load real numbers for the signed-in workspace.
  return {
    stats: { forms: 0, totalResponses: 0, responsesThisWeek: 0 },
    recentForms: [],
    plan: { name: "Free", formsUsed: 0, formsLimit: 2, submissionsUsed: 0, submissionsLimit: 100 },
  };
}

/* ---------- contacts ---------- */

export type Contact = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  formId: string;
  formTitle: string;
  /** ISO date string */
  receivedAt: string;
};

/** One row per person who submitted a form with contact details, newest first. */
export async function getContacts(): Promise<Contact[]> {
  // TODO: query contacts for the signed-in workspace.
  return [];
}

/* ---------- automations ---------- */

export type SequenceStep = {
  id: string;
  kind: "confirmation" | "follow-up";
  /** Hours to wait after the previous step. Follow-ups only. */
  waitHours?: number;
  subject: string;
  body: string;
};

export type Sequence = {
  trigger: "form_submitted";
  active: boolean;
  steps: SequenceStep[];
};

export type AutomationsData = {
  /** true on Creator and Influencer; false shows the upgrade prompt */
  canUse: boolean;
  /** true once an email provider is configured; activation stays off until then */
  emailProviderConnected: boolean;
  sequence: Sequence;
};

const DEFAULT_SEQUENCE: Sequence = {
  trigger: "form_submitted",
  active: false,
  steps: [
    {
      id: "confirmation",
      kind: "confirmation",
      subject: "Thanks for joining us",
      body: "We've received your response. We're glad you're here.",
    },
    {
      id: "follow-up-1",
      kind: "follow-up",
      waitHours: 24,
      subject: "A quick follow-up",
      body: "Here's a little more about what comes next.",
    },
  ],
};

export async function getAutomations(): Promise<AutomationsData> {
  // TODO: canUse = the workspace plan includes email sequences (Creator or higher),
  // emailProviderConnected = a sending provider is configured, sequence = the saved one.
  // Set canUse to true here to preview the editor.
  return { canUse: false, emailProviderConnected: false, sequence: DEFAULT_SEQUENCE };
}

/* ---------- team ---------- */

export type TeamRole = "admin" | "editor" | "viewer";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: "owner" | TeamRole;
  /** true for the signed-in person's own row */
  isYou?: boolean;
};

export type Invitation = {
  id: string;
  email: string;
  role: TeamRole;
  /** ISO date string, seven days after creation */
  expiresAt: string;
  /** Full link to share, e.g. https://yourapp.com/dashboard/team?invite=TOKEN */
  link: string;
};

export type TeamData = {
  /** true on plans with team access (Creator and higher); false shows the upgrade prompt */
  canUse: boolean;
  /** true for the owner and admins */
  canManage: boolean;
  /** Seats included in the plan, e.g. 5 on Creator */
  seatLimit: number;
  members: Member[];
  /** Pending invitations. They count toward the seat limit. */
  invitations: Invitation[];
};

export async function getTeam(): Promise<TeamData> {
  // TODO: load the signed-in workspace's members and pending invitations, and
  // set canUse from the plan. Set canUse to true here to preview the manager.
  return {
    canUse: false,
    canManage: true,
    seatLimit: 5,
    members: [{ id: "you", name: "You", email: "", role: "owner", isYou: true }],
    invitations: [],
  };
}

/* ---------- custom domains ---------- */

export type DomainStatus = "pending" | "verifying" | "active" | "failed";

export type DnsRecord = {
  type: "CNAME" | "A" | "TXT";
  /** Host/name to create at the DNS provider */
  name: string;
  value: string;
};

export type Domain = {
  id: string;
  hostname: string;
  status: DomainStatus;
  /** Records the person must add. Empty until your hosting integration returns them. */
  dnsRecords: DnsRecord[];
  /** Why the last check failed, if it did */
  error?: string;
};

export type DomainsData = {
  /** true on plans with custom domains (Creator and higher); false shows the upgrade prompt */
  canUse: boolean;
  domains: Domain[];
};

export async function getDomains(): Promise<DomainsData> {
  // TODO: load the workspace's domains and set canUse from the plan.
  // Set canUse to true here to preview the manager.
  return { canUse: false, domains: [] };
}

/* ---------- billing ---------- */

export type BillingData = {
  planId: string;
  /** null on the Free plan */
  billing: "monthly" | "yearly" | null;
  usage: { forms: number; submissions: number; seats: number };
  /** ISO date the paid plan renews */
  renewsOn?: string;
  /** A downgrade already scheduled for the end of the period */
  scheduledChange?: { planId: string; effectiveOn: string };
};

export async function getBilling(): Promise<BillingData> {
  // TODO: load the workspace's plan, current usage and renewal date.
  return { planId: "free", billing: null, usage: { forms: 0, submissions: 0, seats: 1 } };
}

/* ---------- account ---------- */

export type AccountData = {
  name: string;
  email: string;
  /** false for people who only sign in with Google, so there's no password to change */
  hasPassword: boolean;
};

export async function getAccount(): Promise<AccountData> {
  // TODO: load the signed-in person's profile from your session/database.
  return { name: "Guest", email: "", hasPassword: true };
}


/* ---------- forms list ---------- */

export type FormListItem = {
  id: string;
  title: string;
  /** e.g. "General", "Event registration" */
  category: string;
  status: FormStatus;
  responses: number;
  /** ISO date string */
  updatedAt: string;
  /** Public link, once published */
  publicUrl?: string;
};

export type FormsData = {
  forms: FormListItem[];
  /** Responses received across all forms in the last 7 days */
  responsesLast7Days: number;
};

export async function getForms(): Promise<FormsData> {
  const session = await getSession();
  if (!session) redirect("/login");

  const forms = await listFormItems(session.uid);
  // TODO: count real responses from the last 7 days once responses are stored.
  return { forms, responsesLast7Days: 0 };
}

/* ---------- AI form builder ---------- */

export type FormDraftField = import("./templates").TField;

export type FormDraft = {
  title: string;
  description?: string;
  fields: TField[];
};
export type BuilderMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Present when the assistant has produced (or updated) a form */
  draft?: FormDraft;
};

export type BuilderConversation = {
  conversationId?: string;
  messages: BuilderMessage[];
};

/** The person's most recent builder conversation, so it's still there when they come back. */
export async function getBuilderConversation(): Promise<BuilderConversation> {
  // TODO: load the saved conversation for the signed-in person.
  return { messages: [] };
}

/* ---------- form editor ---------- */

export type FormEditorData = {
  form: FormDoc;
  responses: FormResponse[];
  planId: string;
  emailProviderConnected: boolean;
};

/** Return null when the form doesn't exist or doesn't belong to the signed-in workspace (shows a 404). */
export async function getFormEditorData(id: string): Promise<FormEditorData | null> {
  const session = await getSession();
  if (!session) redirect("/login");

  const found = await getFormForEditor(session.uid, id);
  if (!found) return null; // not found, or not this person's form: shows a 404

  const profile = await getUserProfile(session.uid);
  return {
    form: found.form,
    responses: found.responses,
    planId: profile?.plan ?? "free",
    emailProviderConnected: false, // TODO: true once an email provider is connected
  };
}