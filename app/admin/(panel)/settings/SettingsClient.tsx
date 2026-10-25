"use client";

import { useRouter } from "next/navigation";
import SettingsView from "@/components/admin/SettingsView";
import type { SettingsData } from "@/components/admin/types";
import { changeAdminPassword, signOutAdmin } from "@/lib/admin-auth-client";
import { saveAdminName, savePlatformSettings, signOutAllMine } from "@/lib/admin-client";

export default function SettingsClient({ data }: { data: SettingsData }) {
  const router = useRouter();
  return (
    <SettingsView
      data={data}
      actions={{
        saveName: async (name) => {
          await saveAdminName(name);
          router.refresh();
        },
        uploadPhoto: async () => {
          throw new Error("Photo upload isn't available in the admin area yet.");
        },
        changePassword: (current, next) => changeAdminPassword(current, next),
        signOutAll: async () => {
          await signOutAllMine();
          await signOutAdmin();
          window.location.href = "/admin/login";
        },
        savePlatform: async (settings, reason) => {
          await savePlatformSettings(settings, reason);
          router.refresh();
        },
      }}
    />
  );
}