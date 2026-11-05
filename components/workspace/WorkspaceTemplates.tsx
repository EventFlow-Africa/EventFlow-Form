"use client";

/*
  The shared template gallery, wired to create a real form.
  Place at: components/workspace/WorkspaceTemplates.tsx
*/

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import TemplateGallery from "@/components/templates/TemplateGallery";
import type { Template } from "@/lib/templates";
import { createFormFromTemplate } from "@/lib/workspace-client";

export default function WorkspaceTemplates() {
  const router = useRouter();
  const pathname = usePathname();
  const [creating, setCreating] = useState("");
  const [error, setError] = useState("");

  // Coming back to this page (Back button, or any visit) always starts fresh.
  // Without this, "Creating…" stays stuck and every Use and Preview click is ignored until a refresh.
  useEffect(() => {
    setCreating("");
    setError("");
  }, [pathname]);

  // Browsers that restore the page from memory on Back fire this event instead.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setCreating("");
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const useTemplate = async (t: Template) => {
    if (creating) return; // ignore double clicks while a form is being made
    setError("");
    setCreating(t.name);
    try {
      const { id } = await createFormFromTemplate(t.id);
      router.push(`/dashboard/forms/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the form. Please try again.");
      setCreating("");
    }
  };

  return (
    <>
      {creating && (
        <p role="status" className="mb-5 rounded-lg bg-[#e3ebfb] px-4 py-3 text-sm font-medium text-[#14246b]">
          Creating your {creating} form…
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {/* The sidebar takes space, so go to three columns a little later than on public pages. */}
      <TemplateGallery onUse={useTemplate} gridClassName="sm:grid-cols-2 xl:grid-cols-3" />
    </>
  );
}