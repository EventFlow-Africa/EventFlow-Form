import type { Metadata } from "next";
import { Suspense } from "react";
import UsersView from "@/components/admin/UsersView";
import { mockUsersPage } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Users", robots: { index: false, follow: false } };

async function Content({ searchParams }: { searchParams: Promise<{ q?: string; plan?: string; status?: string }> }) {
  const { q = "", plan = "", status = "" } = await searchParams;
  // SWAP LATER: const page = await listUsers({ q, plan, status, cursor });
  return <UsersView page={mockUsersPage({ q, plan, status })} />;
}

export default function Page(props: { searchParams: Promise<{ q?: string; plan?: string; status?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}