import { adminDb } from "./firebase-admin";
import type { PlatformSettings } from "@/components/admin/types";

export const DEFAULT_SETTINGS: PlatformSettings = {
  signupsOpen: true,
  publicSubmissionsOpen: true,
  aiDailyLimit: 40,
  announcement: { active: false, text: "" },
};

/** Turns whatever is stored into safe settings. Anything missing or odd falls back to the default. */
export function normalizeSettings(raw: unknown): PlatformSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const a = r.announcement && typeof r.announcement === "object" ? (r.announcement as Record<string, unknown>) : {};
  const limit = Number(r.aiDailyLimit);
  return {
    signupsOpen: r.signupsOpen !== false,
    publicSubmissionsOpen: r.publicSubmissionsOpen !== false,
    aiDailyLimit: Number.isInteger(limit) && limit >= 0 && limit <= 1000 ? limit : DEFAULT_SETTINGS.aiDailyLimit,
    announcement: { active: a.active === true, text: typeof a.text === "string" ? a.text.trim().slice(0, 280) : "" },
  };
}

/** One read of platform_settings/global. If it fails, everything stays open rather than blocking customers. */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await adminDb.collection("platform_settings").doc("global").get();
    return normalizeSettings(snap.data());
  } catch (err) {
    console.error("[settings] couldn't read platform settings:", err);
    return DEFAULT_SETTINGS;
  }
}