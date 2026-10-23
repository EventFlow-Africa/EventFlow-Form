import AdminShell from "@/components/admin/AdminShell";

// TEMPORARY: placeholder admin and NO access check yet.
// Phase 1 of the backend replaces this with requireAdmin() inside <Suspense>.
// Do not deploy this version with real data.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell admin={{ name: "Test Admin", email: "admin@example.com", role: "super_admin" }}>
      {children}
    </AdminShell>
  );
}