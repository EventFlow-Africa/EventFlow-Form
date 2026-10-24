/*
  Toasts, built on the "sonner" library.   Install once:  npm i sonner
  Place at: lib/toast.ts
  Usage:  toast.success("Saved");  toast.error("Couldn't save");  notifyError(err);
*/

import { toast as sonner } from "sonner";

/** Where the "Upgrade plan" button takes people. Change this to your real pricing / plan page. */
export const UPGRADE_HREF = "/pricing";

/** Messages that mean "your plan doesn't allow this". They get an Upgrade button. */
export const isUpgradeMessage = (m: string) =>
  /\bupgrade\b|\bplan includes\b|\b(builder|creator|influencer)\b[^.]*\band above\b/i.test(m);

const SECONDS = 1000;

function showError(message: string, upgrade: boolean) {
  const text = message.trim();
  if (!text) return;
  sonner.error(text, {
    id: text, // the same message twice shows once
    duration: (upgrade ? 15 : 8) * SECONDS,
    ...(upgrade ? { action: { label: "Upgrade plan", onClick: () => window.location.assign(UPGRADE_HREF) } } : {}),
  });
}

export const toast = {
  success: (message: string) => sonner.success(message, { id: message, duration: 4 * SECONDS }),
  info: (message: string) => sonner.info(message, { id: message, duration: 5 * SECONDS }),
  /** Plan messages automatically get an Upgrade button. */
  error: (message: string) => showError(message, isUpgradeMessage(message)),
  /** Always shows the Upgrade button. */
  upgrade: (message: string) => showError(message, true),
};

/** One call for a catch block: shows the error's own message (with an Upgrade button when it's a plan message). */
export function notifyError(err: unknown, fallback = "Something went wrong. Please try again.") {
  toast.error(err instanceof Error && err.message ? err.message : fallback);
}