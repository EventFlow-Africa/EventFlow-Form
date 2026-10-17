import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

// The shell reads the current URL on the client (usePathname), so it must sit inside Suspense.
// The fallback keeps the dark sidebar column in place so the page doesn't jump.
function ShellFallback() {
  return (
    <div className="flex min-h-screen" aria-hidden>
      <div className="hidden w-[272px] shrink-0 bg-ink lg:block" />
      <div className="flex-1" />
    </div>
  );
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}