/*
  Data helpers for the workspace pages.
  Place at: lib/workspace-data.ts

  Server-side helpers. Replace the bodies with real queries.
  Until then the pages render their empty states.
*/
import { redirect } from "next/navigation";
import type { TField } from "./templates";
import { getSession } from "./session";
import { getUserProfile, hasPasswordSignIn } from "./user-profile";
import { getFormForEditor, getFormTotals, getUsageSummary, listContacts, listFormItems } from "./forms-store";
import { listInvitations, listMembers } from "./team-store";
import { getSubscription } from "./billing-store";
import { loadConversation } from "./builder-store";
import { getWorkspaceContext, roleAtLeast } from "./workspace";
import type { FormDoc, FormField, FormResponse } from "./form-types";
import { getSequence, listSequenceStates } from "./automations-store";
import { isEmailConfigured } from "./email";
import { getPlan, hasAutomations } from "./plans";
import { listDomains } from "./domains";
import { toDomain } from "./domain-types";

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
  /** The name people see as the sender. Empty means the form's sender name. */
  fromName?: string;
  steps: SequenceStep[];
};

export type AutomationFormOption = {
  id: string;
  title: string;
  /** This form's sequence is switched on */
  active: boolean;
};

export type AutomationsData = {
  /** true on the Influencer plan; false shows the upgrade prompt */
  canUse: boolean;
  /** true once an email provider is configured; activation stays off until then */
  emailProviderConnected: boolean;
  /** The person's forms, so they can pick which one the emails are for */
  forms: AutomationFormOption[];
  /** The form being edited, or null if there are no forms yet */
  formId: string | null;
  formTitle: string;
  sequence: Sequence;
};

const DEFAULT_SEQUENCE: Sequence = {
  trigger: "form_submitted",
  active: false,
  steps: [
    {
      id: "follow-up-1",
      kind: "follow-up",
      waitHours: 24,
      subject: "A quick follow-up",
      body: "Hi {{first_name}}, here's a little more about what comes next.",
    },
  ],
};


export async function getAutomations(wantedFormId?: string): Promise<AutomationsData> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  const profile = await getUserProfile(ctx.workspaceId);
  const canUse = hasAutomations(profile?.plan ?? "free");
  const base = { canUse, emailProviderConnected: isEmailConfigured() };
  if (!canUse) return { ...base, forms: [], formId: null, formTitle: "", sequence: DEFAULT_SEQUENCE };

  const [items, states] = await Promise.all([listFormItems(ctx.workspaceId), listSequenceStates(ctx.workspaceId)]);
  const forms = items.map((f) => ({ id: f.id, title: f.title, active: states.get(f.id)?.active === true }));
  const chosen = forms.find((f) => f.id === wantedFormId) ?? forms[0];
  if (!chosen) return { ...base, forms, formId: null, formTitle: "", sequence: DEFAULT_SEQUENCE };

  // A form without its own sequence starts from the old shared one (if there was one), switched off.
  const own = await getSequence(ctx.workspaceId, chosen.id);
  const template = own ?? (await getSequence(ctx.workspaceId));
  const sequence: Sequence = own ?? { ...(template ?? DEFAULT_SEQUENCE), active: false };

  return { ...base, forms, formId: chosen.id, formTitle: chosen.title || "Untitled form", sequence };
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
    /** The signed-in person's role in this workspace */
  role: Member["role"];
};

/* ---------- custom domains ---------- */

export type DomainStatus = "pending" | "verifying" | "active" | "failed" | "paused";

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
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  // Owners and admins manage domains; everyone else sees the page without the controls.
  const info = await listDomains(ctx.workspaceId);
  return { canUse: info.allowed, domains: info.domains.map(toDomain) };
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


/* ---------- account ---------- */

export type AccountData = {
  name: string;
  email: string;
  /** false for people who only sign in with Google, so there's no password to change */
  hasPassword: boolean;
    /** The photo to show: their uploaded one, otherwise their Google photo */
  photoUrl: string | null;
  hasCustomPhoto: boolean;
};

export async function getAccount(): Promise<AccountData> {
  const session = await getSession();
  if (!session) redirect("/login");

  const [profile, hasPassword] = await Promise.all([getUserProfile(session.uid), hasPasswordSignIn(session.uid)]);
  const custom = !!profile?.photoVersion;
  return {
    name: profile?.name || session.email.split("@")[0] || "",
    email: profile?.email || session.email,
    hasPassword,
    hasCustomPhoto: custom,
    photoUrl: custom ? `/api/account/photo/${profile!.photoVersion}` : (session.picture ?? null),
  };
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


/* ---------- AI form builder ---------- */

export type FormDraftField = import("./templates").TField;

export type FormDraft = {
  title: string;
  description?: string;
  fields: FormField[];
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
/** The person's most recent builder conversation, so it's still there when they come back. */
export async function getBuilderConversation(): Promise<BuilderConversation> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");
  return loadConversation(ctx.userId);
}

/* ---------- form editor ---------- */

export type FormEditorData = {
  form: FormDoc;
  responses: FormResponse[];
  planId: string;
  emailProviderConnected: boolean;
};

export async function getOverview(): Promise<WorkspaceOverview> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");
  const ws = ctx.workspaceId;

  const [forms, usage, profile] = await Promise.all([listFormItems(ws), getUsageSummary(ws), getUserProfile(ws)]);
  const plan = getPlan(profile?.plan ?? "free") ?? getPlan("free")!;

  return {
    stats: {
      forms: forms.length,
      totalResponses: forms.reduce((sum, f) => sum + f.responses, 0),
      responsesThisWeek: usage.responsesLast7Days,
    },
    recentForms: forms.slice(0, 5).map((f) => ({
      id: f.id,
      title: f.title,
      status: f.status,
      responses: f.responses,
      updatedAt: f.updatedAt,
    })),
    plan: {
      name: plan.name,
      formsUsed: forms.length,
      formsLimit: plan.limits.forms,
      submissionsUsed: usage.submissionsThisMonth,
      submissionsLimit: plan.limits.submissions,
    },
  };
}

export async function getContacts(): Promise<Contact[]> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");
  return listContacts(ctx.workspaceId);
}

export async function getForms(): Promise<FormsData> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  const [forms, usage] = await Promise.all([listFormItems(ctx.workspaceId), getUsageSummary(ctx.workspaceId)]);
  return { forms, responsesLast7Days: usage.responsesLast7Days };
}

export async function getBilling(): Promise<BillingData> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");
  const ws = ctx.workspaceId;

  const [totals, usage, profile, members, subscription] = await Promise.all([
    getFormTotals(ws),
    getUsageSummary(ws),
    getUserProfile(ws),
    listMembers(ws, ctx.userId),
    getSubscription(ws),
  ]);
  const planId = getPlan(profile?.plan ?? "free") ? (profile?.plan ?? "free") : "free";

  return {
    planId,
    billing: subscription.billing,
    renewsOn: subscription.renewsOn,
    scheduledChange: subscription.scheduledChange,
    usage: { forms: totals.forms, submissions: usage.submissionsThisMonth, seats: members.length },
  };
}

export async function getFormEditorData(id: string): Promise<FormEditorData | null> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  const found = await getFormForEditor(ctx.workspaceId, id);
  if (!found) return null; // not found, or not this workspace's form: shows a 404

  const profile = await getUserProfile(ctx.workspaceId);
  return {
    form: found.form,
    responses: found.responses,
    planId: profile?.plan ?? "free",
        emailProviderConnected: isEmailConfigured(),
  };
}

export async function getTeam(): Promise<TeamData> {
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/login");

  const profile = await getUserProfile(ctx.workspaceId);
  const plan = getPlan(profile?.plan ?? "free") ?? getPlan("free")!;
  const canManage = roleAtLeast(ctx.role, "admin");

  const [members, invitations] = await Promise.all([
    listMembers(ctx.workspaceId, ctx.userId),
    canManage ? listInvitations(ctx.workspaceId) : Promise.resolve([]),
  ]);

  return {
    canUse: plan.limits.seats > 1, // plans with more than one seat include team access
    canManage,
    seatLimit: plan.limits.seats,
    members,
    invitations,
    role: ctx.role,
  };
}