import { Suspense } from "react";
import type { Metadata } from "next";
import AiBuilder from "@/components/workspace/AiBuilder";
import { getBuilderConversation } from "@/lib/workspace-data";
import { getWorkspaceUser } from "@/lib/workspace-session";

export const metadata: Metadata = { title: "Create with AI | EventFlow Forms" };

async function BuildContent() {
  const [user, conversation] = await Promise.all([getWorkspaceUser(), getBuilderConversation()]);
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <>
      <header className="flex items-center gap-4 border-b border-[#e3e8f0] pb-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2a55d4] to-[#14246b]">
          <span className="flex flex-col gap-[3px]" aria-hidden>
            <span className="block h-[2px] w-4 rounded bg-white" />
            <span className="block h-[2px] w-3 rounded bg-white" />
            <span className="block h-[2px] w-4 rounded bg-white" />
          </span>
        </span>
        <div>
          <h1 className="text-xl font-medium text-[#0b1437]">Create with AI</h1>
          <p className="text-sm text-[#5b6478]">EventFlow Forms</p>
        </div>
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