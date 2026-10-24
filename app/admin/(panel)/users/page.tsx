import type { Metadata } from "next";
import { Suspense } from "react";
import UsersView from "@/components/admin/UsersView";
import { requireAdmin } from "@/lib/admin";
import { listUsers } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Users", robots: { index: false, follow: false } };

type SP = Promise<{ q?: string; plan?: string; status?: string; cursor?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const { q = "", plan = "", status = "", cursor = "" } = await searchParams;
  return <UsersView page={await listUsers({ q, plan, status, cursor })} />;
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}