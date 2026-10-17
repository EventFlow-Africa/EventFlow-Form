"use client";

import { Canvas } from "./Canvas";
import { Inspector } from "./Inspector";
import { Palette } from "./Palette";

export function EditorBody() {
  return (
    <div className="grid lg:h-full lg:grid-cols-[13.5rem_minmax(0,1fr)_21rem] lg:overflow-hidden">
      <aside className="border-b border-black/[0.08] p-3 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-4">
        <Palette />
      </aside>
      <section className="bg-mist p-4 sm:p-8 lg:overflow-y-auto">
        <Canvas />
      </section>
      <aside className="border-t border-black/[0.08] bg-white lg:overflow-y-auto lg:border-l lg:border-t-0">
        <Inspector />
      </aside>
    </div>
  );
}