import { connection } from "next/server";
import { getPlatformSettings } from "@/lib/platform-settings";

/** Render inside <Suspense fallback={null}>. Shows nothing unless an admin turned the banner on. */
export default async function AnnouncementBanner() {
  await connection();
  const { announcement } = await getPlatformSettings();
  if (!announcement.active || !announcement.text) return null;
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
      {announcement.text}
    </div>
  );
}