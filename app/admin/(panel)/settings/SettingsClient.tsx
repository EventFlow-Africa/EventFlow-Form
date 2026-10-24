"use client";

import { useRouter } from "next/navigation";
import SettingsView from "@/components/admin/SettingsView";
import type { SettingsData } from "@/components/admin/types";
import { changePassword, signOut, updateProfile, uploadProfilePhoto } from "@/lib/auth-client";
import { saveAdminName, savePlatformSettings, signOutAllMine } from "@/lib/admin-client";

/** Centre-crops to a 256px square JPEG data URL. */
async function squareJpeg(file: File): Promise<string> {
  if (file.size > 8 * 1024 * 1024) throw new Error("Choose a photo under 8 MB.");
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export default function SettingsClient({ data }: { data: SettingsData }) {
  const router = useRouter();
  return (
    <SettingsView
      data={data}
      actions={{
        saveName: async (name) => {
          await saveAdminName(name);
          await updateProfile({ name }); // keeps the customer profile name the same
          router.refresh();
        },
        uploadPhoto: async (file) => {
          await uploadProfilePhoto(await squareJpeg(file));
        },
        changePassword: (currentPassword, newPassword) => changePassword({ currentPassword, newPassword }),
        signOutAll: async () => {
          await signOutAllMine();
          await signOut();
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