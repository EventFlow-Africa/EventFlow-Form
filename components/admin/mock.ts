import type { AdminsData, AuditPageData, AuditRow, FormsPageData, OverviewData, PlanId, PlansData, SettingsData, SystemData, UserDetail, UserRow, UsersPage } from "./types";
const plans: PlanId[] = ["free", "builder", "creator", "influencer"];

export const mockOverview: OverviewData = {
  totalUsers: 1284, newUsers7: 42, newUsers30: 181,
  workspacesByPlan: { free: 1010, builder: 188, creator: 64, influencer: 22 },
  totalForms: 3120, publishedForms: 1875, responsesThisMonth: 48210,
  estimatedRevenue: 188 * 3800 + 64 * 8000 + 22 * 15000,
  aiMessagesToday: 612, emailsSent7: 940, emailsFailed7: 6, emailsQueued: 14,
  signupsPerDay: Array.from({ length: 30 }, (_, i) => ({ label: `Day ${i + 1}`, value: (i * 7) % 11 })),
  latestSignups: Array.from({ length: 10 }, (_, i) => ({
    uid: `u${i}`, name: `Sample User ${i + 1}`, email: `user${i + 1}@example.com`,
    plan: plans[i % 4], joined: "Today",
  })),
  latestForms: Array.from({ length: 10 }, (_, i) => ({
    id: `f${i}`, title: `Sample Form ${i + 1}`, ownerEmail: `owner${i + 1}@example.com`, publishedAt: "Today",
  })),
  attention: { failedEmails: 6, flaggedForms: 0, suspendedUsers: 3 },
};

const rows: UserRow[] = Array.from({ length: 25 }, (_, i) => ({
  uid: `u${i}`, name: `Sample User ${i + 1}`, email: `user${i + 1}@example.com`,
  plan: plans[i % 4], forms: i % 6, joined: "12 Oct 2026", suspended: i % 9 === 0,
}));

export const mockUsersPage = (filters: UsersPage["filters"]): UsersPage => ({
  rows, nextCursor: "mock-cursor", filters,
});

export const mockUserDetail = (uid: string): UserDetail => ({
  ...rows[0], uid,
  workspace: { kind: "owner" }, usage: { used: 3420, limit: 5000 },
  formsLimit: 5, lastSignIn: "22 Oct 2026, 09:14",
});

export const mockFormsPage = (filters: FormsPageData["filters"]): FormsPageData => ({
  rows: Array.from({ length: 25 }, (_, i) => ({
    id: `f${i}`,
    title: `Sample Form ${i + 1}`,
    slug: `sample-form-${i + 1}`,
    ownerEmail: `owner${(i % 8) + 1}@example.com`,
    status: i % 3 === 0 ? "draft" : "published",
    responses: (i * 37) % 400,
    created: "10 Oct 2026",
  })),
  nextCursor: "mock-cursor",
  filters,
});

export const mockPlans: PlansData = {
  prices: { free: 0, builder: 3800, creator: 8000, influencer: 15000 },
  usersByPlan: { free: 1010, builder: 188, creator: 64, influencer: 22 },
  changes: [
    { id: "c1", at: "22 Oct 2026, 14:02", actorEmail: "admin@example.com", targetEmail: "user3@example.com", from: "free", to: "builder", reason: "Paid by bank transfer, ref 88213" },
    { id: "c2", at: "20 Oct 2026, 09:40", actorEmail: "admin@example.com", targetEmail: "user9@example.com", from: "creator", to: "free", reason: "Subscription not renewed" },
  ],
};

export const mockSystem: SystemData = {
  queue: { size: 14, oldestDue: "3 minutes ago" },
  emailLog: Array.from({ length: 50 }, (_, i) => ({
    id: `e${i}`,
    at: `23 Oct 2026, ${String(16 - Math.floor(i / 10)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`,
    to: `person${i + 1}@example.com`,
    subject: i % 2 ? "Thanks for your response" : "New response received",
    kind: i % 2 ? "confirmation" : "notification",
    status: i % 11 === 0 ? "failed" : "sent",
    error: i % 11 === 0 ? "Mailbox unavailable" : "",
  })),
  suppressions: 27,
  aiDailyLimit: 40,
  aiTop: Array.from({ length: 10 }, (_, i) => ({ email: `user${i + 1}@example.com`, messages: 40 - i * 3 })),
  cron: { lastRunAt: "2 minutes ago", sent: 31, failed: 1 },
};

export const mockAdmins: AdminsData = {
  me: { uid: "a1", role: "super_admin" },
  admins: [
    { uid: "a1", email: "you@example.com", name: "You", role: "super_admin", status: "active", lastSeen: "Just now" },
    { uid: "a2", email: "ade@example.com", name: "Ade", role: "admin", status: "active", lastSeen: "Yesterday" },
    { uid: "a3", email: "chi@example.com", name: "Chi", role: "admin", status: "disabled", lastSeen: "3 weeks ago" },
  ],
  invites: [
    { id: "tok1", email: "new.person@example.com", role: "admin", invitedBy: "you@example.com", expires: "in 31 hours" },
  ],
};

const auditRows: AuditRow[] = Array.from({ length: 25 }, (_, i) => ({
  id: `l${i}`,
  at: `22 Oct 2026, ${String(18 - (i % 10)).padStart(2, "0")}:${String((i * 13) % 60).padStart(2, "0")}`,
  actorEmail: i % 3 ? "you@example.com" : "ade@example.com",
  action: ["plan.change", "user.suspend", "form.unpublish", "admin.invite"][i % 4],
  targetType: ["user", "user", "form", "admin"][i % 4],
  targetId: `id_${i}`,
  summary: ["Changed plan free → builder", "Suspended account", "Unpublished form", "Invited an admin"][i % 4],
  reason: i % 4 === 3 ? "" : "Sample reason for this action",
}));

export const mockAuditPage = (filters: AuditPageData["filters"]): AuditPageData => ({
  rows: auditRows, nextCursor: "mock-cursor", filters,
});

export const mockSettings: SettingsData = {
  isSuperAdmin: true,
  profile: { name: "You", email: "you@example.com" },
  recent: auditRows.slice(0, 5),
  platform: {
    signupsOpen: true, publicSubmissionsOpen: true, aiDailyLimit: 40,
    announcement: { active: false, text: "" },
  },
};