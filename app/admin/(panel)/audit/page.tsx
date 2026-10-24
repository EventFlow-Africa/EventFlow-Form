import type { Metadata } from "next";
import { Suspense } from "react";
import AuditView from "@/components/admin/AuditView";
import { requireAdmin } from "@/lib/admin";
import { listAudit } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Audit log", robots: { index: false, follow: false } };

type SP = Promise<{ actor?: string; action?: string; from?: string; to?: string; cursor?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const { actor = "", action = "", from = "", to = "", cursor = "" } = await searchParams;
  return <AuditView page={await listAudit({ actor, action, from, to, cursor })} />;
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}