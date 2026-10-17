"use client";

import { EditorHeader } from "./EditorHeader";

/** Fills the screen on desktop so the palette, canvas and panel can scroll on their own. */
export function EditorFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col lg:h-screen lg:min-h-0">
      <EditorHeader />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}