"use client";

/*
  Mount ONCE in your dashboard layout:  <Toaster />   (you already did this; just replace this file)
  Place at: components/ui/Toaster.tsx
*/

import { Toaster as Sonner } from "sonner";

export default function Toaster() {
  return (
    <Sonner
      position="top-center"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          actionButton: "!bg-[#14246b] !text-white !font-medium !rounded-lg !px-4 !h-9",
        },
      }}
    />
  );
}