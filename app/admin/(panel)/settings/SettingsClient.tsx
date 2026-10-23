"use client";

import SettingsView from "@/components/admin/SettingsView";
import type { SettingsData } from "@/components/admin/types";

const wait = (): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, 500));

export default function SettingsClient({ data }: { data: SettingsData }) {
  // SWAP LATER:
  //  saveName / uploadPhoto / changePassword -> updateProfile, uploadProfilePhoto, changePassword from lib/auth-client.ts
  //  signOutAll -> POST /api/admin/me/signout-all, then send the person to /admin/login
  //  savePlatform -> PUT /api/admin/settings
  return (
    <SettingsView
      data={data}
      actions={{
        saveName: wait, uploadPhoto: wait, changePassword: wait, signOutAll: wait, savePlatform: wait,
      }}
    />
  );
}