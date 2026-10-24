"use client";

import { useRouter } from "next/navigation";
import FormsView from "@/components/admin/FormsView";
import type { FormsPageData } from "@/components/admin/types";
import { deleteForm, unpublishForm } from "@/lib/admin-client";

export default function FormsClient({ page, isSuperAdmin }: { page: FormsPageData; isSuperAdmin: boolean }) {
  const router = useRouter();
  return (
    <FormsView
      page={page}
      isSuperAdmin={isSuperAdmin}
      actions={{
        unpublish: async (id, reason) => { await unpublishForm(id, reason); router.refresh(); },
        remove: async (id, reason) => { await deleteForm(id, reason); router.refresh(); },
      }}
    />
  );
}