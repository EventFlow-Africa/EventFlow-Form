import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { requireAdmin } from "@/lib/admin";

/** Runs before anything streams, so a signed-out visitor gets a real redirect. */
async function CookieGate({ children }: { children: React.ReactNode }) {
  // The admin area has its own cookie, separate from the customer app's __session.
  const hasCookie = Boolean((await cookies()).get("__admin_session")?.value);
  if (!hasCookie) redirect("/admin/login");
  return <>{children}</>;
}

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
      <CookieGate>
        <Guarded>{children}</Guarded>
      </CookieGate>
    </Suspense>
  );
}