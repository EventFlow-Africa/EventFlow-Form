"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import AdminSidebar from "./AdminSidebar";

type Props = {
  admin: { name: string; email: string; role: "super_admin" | "admin" };
  children: React.ReactNode;
};

export default function AdminShell({ admin, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleSignOut() {
    // HOOK: wire to `signOut` from lib/auth-client.ts once I've seen that file
    // (it must also clear the __session cookie). Then go to /admin/login.
    await signOut(); // clears the __session cookie and the Firebase sign-in
    window.location.href = "/admin/login";
  }

  return (
    <div className="flex min-h-screen bg-[#f7f9fd] text-[#0b1437]">
      <AdminSidebar
        admin={admin}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center gap-3 border-b border-[#e3e8f0] bg-white px-4 py-3 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-md p-1.5 text-[#14246b] hover:bg-[#f6f8fc]"
          >
            <Menu size={20} />
          </button>
          <span className="font-dela text-sm text-[#14246b]">Admin</span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}