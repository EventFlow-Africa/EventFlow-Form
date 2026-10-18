/*
  Place at: app/dashboard/layout.tsx
  Every page under /dashboard gets the sidebar automatically.
*/

import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace/WorkspaceShell";
import { getWorkspaceUser } from "@/lib/workspace-session";

export const metadata: Metadata = {
  title: "Workspace | EventFlow Forms",
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getWorkspaceUser();
  return <WorkspaceShell user={user}>{children}</WorkspaceShell>;
}