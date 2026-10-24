import { Suspense } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { requireAdmin } from "@/lib/admin";

async function Guarded({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <AdminShell admin={{ name: admin.name, email: admin.email, role: admin.role }}>{children}</AdminShell>
  );
}

function Skeleton() {
  return (
    <div className="flex min-h-screen bg-[#f7f9fd]">
      <div className="hidden w-64 bg-[#081030] lg:block" />
      <div className="flex-1 p-8">
        <div className="h-8 w-48 animate-pulse rounded bg-[#e3e8f0]" />
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Guarded>{children}</Guarded>
    </Suspense>
  );
}