import type { Metadata } from "next";
import { Suspense } from "react";
import AuditView from "@/components/admin/AuditView";
import { mockAuditPage } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Audit log", robots: { index: false, follow: false } };

type SP = Promise<{ actor?: string; action?: string; from?: string; to?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const { actor = "", action = "", from = "", to = "" } = await searchParams;
  // SWAP LATER: const page = await listAudit({ actor, action, from, to, cursor });
  return <AuditView page={mockAuditPage({ actor, action, from, to })} />;
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}