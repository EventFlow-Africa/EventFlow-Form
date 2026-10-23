"use client";

import UserDetailView from "@/components/admin/UserDetailView";
import type { UserDetail } from "@/components/admin/types";

const stub = async () => {
  // SWAP LATER: call the real /api/admin/users/[uid]/... routes via lib/admin-client.ts,
  // then router.refresh() so the page shows the new data.
  await new Promise((r) => setTimeout(r, 500));
};

export default function UserDetailClient({ user }: { user: UserDetail }) {
  return (
    <UserDetailView
      user={user}
      actions={{ changePlan: stub, suspend: stub, restore: stub, signOutEverywhere: stub }}
    />
  );
}