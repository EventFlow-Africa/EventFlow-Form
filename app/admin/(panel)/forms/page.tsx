import type { Metadata } from "next";
import { Suspense } from "react";
import FormsClient from "./FormsClient";
import { requireAdmin } from "@/lib/admin";
import { listForms } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · Forms", robots: { index: false, follow: false } };

type SP = Promise<{ q?: string; status?: string; cursor?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const admin = await requireAdmin();
  const { q = "", status = "", cursor = "" } = await searchParams;
  return <FormsClient page={await listForms({ q, status, cursor })} isSuperAdmin={admin.role === "super_admin"} />;
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}