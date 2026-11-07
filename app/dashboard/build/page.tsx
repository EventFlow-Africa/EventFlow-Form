import { Suspense } from "react";
import type { Metadata } from "next";
import AiBuilder from "@/components/workspace/AiBuilder";
import { getBuilderConversation } from "@/lib/workspace-data";
import { getWorkspaceUser } from "@/lib/workspace-session";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Create with AI | EventFlow Forms" };

async function BuildContent() {
  const [user, conversation] = await Promise.all([getWorkspaceUser(), getBuilderConversation()]);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <>
      <header className="hidden md:flex items-center gap-4 border-b border-[#e3e8f0] pb-5">
        <Logo size="md" />
      </header>

      <AiBuilder firstName={firstName} initial={conversation} />
    </>
  );
}

export default function BuildPage() {
  return (
    <Suspense fallback={null}>
      <BuildContent />
    </Suspense>
  );
}