"use client";

import { useRouter } from "next/navigation";
import UserDetailView from "@/components/admin/UserDetailView";
import type { UserDetail } from "@/components/admin/types";
import { changeUserPlan, restoreUser, signOutUser, suspendUser } from "@/lib/admin-client";

export default function UserDetailClient({ user }: { user: UserDetail }) {
  const router = useRouter();
  return (
    <UserDetailView
      user={user}
      actions={{
        changePlan: async (planId, duration, reason) => { await changeUserPlan(user.uid, planId, duration, reason); router.refresh(); },
        suspend: async (reason) => { await suspendUser(user.uid, reason); router.refresh(); },
        restore: async (reason) => { await restoreUser(user.uid, reason); router.refresh(); },
        signOutEverywhere: async (reason) => { await signOutUser(user.uid, reason); router.refresh(); },
      }}
    />
  );
}