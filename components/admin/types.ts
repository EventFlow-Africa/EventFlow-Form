export type PlanId = "free" | "builder" | "creator" | "influencer";

export type OverviewData = {
  totalUsers: number;
  newUsers7: number;
  newUsers30: number;
  workspacesByPlan: Record<PlanId, number>;
  totalForms: number;
  publishedForms: number;
  responsesThisMonth: number;
  /** What current paying customers add up to per month (a forecast). */
  estimatedRevenue: number;
  /** Real money received through Paystack this month (naira). */
  revenueThisMonth: number;
  aiMessagesToday: number;
  emailsSent7: number;
  emailsFailed7: number;
  emailsQueued: number;
  signupsPerDay: { label: string; value: number }[];
  latestSignups: { uid: string; name: string; email: string; plan: PlanId; joined: string }[];
  latestForms: { id: string; title: string; ownerEmail: string; publishedAt: string }[];
  attention: { failedEmails: number; flaggedForms: number; suspendedUsers: number };
};

export type UserRow = {
  uid: string;
  name: string;
  email: string;
  plan: PlanId;
  forms: number;
  joined: string;
  suspended: boolean;
};

export type UserDetail = UserRow & {
  workspace: { kind: "owner" } | { kind: "member"; ownerEmail: string; ownerUid: string };
  usage: { used: number; limit: number };
  formsLimit: number;
  /** The day a paid plan ends, or "" when it has no end date. */
  planEndsOn: string;
  /** True when the end date has passed. */
  planEnded: boolean;
  lastSignIn: string;
  /** When a timed plan ends, or null if it has no end date. */
  planExpires: string | null;
};

export type UsersPage = {
  rows: UserRow[];
  nextCursor: string | null;
  filters: { q: string; plan: string; status: string };
};

export type FormRow = {
  id: string;
  title: string;
  slug: string;
  ownerEmail: string;
  status: "draft" | "published";
  responses: number;
  created: string;
};

export type FormsPageData = {
  rows: FormRow[];
  nextCursor: string | null;
  filters: { q: string; status: string };
};

export type PlanChange = {
  id: string;
  at: string;
  actorEmail: string;
  targetEmail: string;
  from: PlanId;
  to: PlanId;
  /** The end date that was set, or "" if there was none. */
  endsOn: string;
  reason: string;
};

export type PaymentRow = {
  reference: string;
  email: string;
  plan: PlanId;
  billing: "monthly" | "yearly";
  /** Naira actually charged (after any discount). */
  amount: number;
  discountPercent: number;
  status: string;
  date: string;
};

export type SubscriberRow = {
  uid: string;
  name: string;
  email: string;
  plan: PlanId;
  billing: "monthly" | "yearly" | "";
  /** "" means the plan has no end date. */
  endsOn: string;
  ended: boolean;
  scheduledTo: PlanId | null;
};

export type PlansData = {
  /** Monthly prices in naira. Later: read from lib/plans.ts so there is one source of truth. */
  prices: Record<PlanId, number>;
  usersByPlan: Record<PlanId, number>;
  revenueThisMonth: number;
  paymentsThisMonth: number;
  revenueAllTime: number;
  payments: PaymentRow[];
  subscribers: SubscriberRow[];
  changes: PlanChange[];
};

export type EmailLogRow = {
  id: string;
  at: string;
  to: string;
  subject: string;
  kind: string;
  status: "sent" | "failed";
  error: string;
};

export type SystemData = {
  queue: { size: number; oldestDue: string | null };
  emailLog: EmailLogRow[];
  suppressions: number;
  aiDailyLimit: number;
  aiTop: { email: string; messages: number }[];
  cron: { lastRunAt: string | null; sent: number; failed: number };
};


export type AdminRole = "super_admin" | "admin";

export type AdminRow = {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  status: "active" | "disabled";
  lastSeen: string;
};

export type InviteRow = {
  /** The invite token, used only as the id in resend/revoke API calls. */
  id: string;
  email: string;
  role: AdminRole;
  invitedBy: string;
  expires: string;
};

export type AdminsData = {
  me: { uid: string; role: AdminRole };
  admins: AdminRow[];
  invites: InviteRow[];
};

export type AuditRow = {
  id: string;
  at: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  reason: string;
};

export type AuditPageData = {
  rows: AuditRow[];
  nextCursor: string | null;
  filters: { actor: string; action: string; from: string; to: string };
};

export type PlatformSettings = {
  signupsOpen: boolean;
  publicSubmissionsOpen: boolean;
  aiDailyLimit: number;
  announcement: { active: boolean; text: string };
};

export type SettingsData = {
  isSuperAdmin: boolean;
  profile: { name: string; email: string };
  recent: AuditRow[];
  platform: PlatformSettings;
};


export type DurationId = "1m" | "3m" | "6m" | "1y" | "none";