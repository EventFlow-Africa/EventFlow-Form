import { Suspense } from "react";
import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace/WorkspaceShell";
import Toaster from "@/components/ui/Toaster";
import { getWorkspaceUser } from "@/lib/workspace-session";
import AnnouncementBanner from "@/components/workspace/AnnouncementBanner";

export const metadata: Metadata = {
  title: "Workspace | EventFlow Forms",
  robots: { index: false },
};

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const user = await getWorkspaceUser();
    return (
    <WorkspaceShell user={user}>
      <Suspense fallback={null}>
        <AnnouncementBanner />
      </Suspense>
      {children}
    </WorkspaceShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-[#f7f9fd]">
      <div className="hidden w-[15rem] shrink-0 bg-[#081030] lg:block" />
      <div className="flex-1" />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthedShell>{children}</AuthedShell>
      <Toaster />
    </Suspense>
  );
}