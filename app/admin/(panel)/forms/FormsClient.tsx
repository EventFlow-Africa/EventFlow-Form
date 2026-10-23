"use client";

import FormsView from "@/components/admin/FormsView";
import type { FormsPageData } from "@/components/admin/types";

const stub = async () => {
  // SWAP LATER: call /api/admin/forms/[id]/unpublish and DELETE /api/admin/forms/[id]
  // via lib/admin-client.ts, then router.refresh().
  await new Promise((r) => setTimeout(r, 500));
};

export default function FormsClient({ page, isSuperAdmin }: { page: FormsPageData; isSuperAdmin: boolean }) {
  return <FormsView page={page} isSuperAdmin={isSuperAdmin} actions={{ unpublish: stub, remove: stub }} />;
}