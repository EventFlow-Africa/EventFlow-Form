import type { Metadata } from "next";
import { Suspense } from "react";
import FormsClient from "./FormsClient";
import { mockFormsPage } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · Forms", robots: { index: false, follow: false } };

type SP = Promise<{ q?: string; status?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const { q = "", status = "" } = await searchParams;
  // SWAP LATER: const page = await listForms({ q, status, cursor });
  //             const admin = await requireAdmin();  isSuperAdmin = admin.role === "super_admin"
  return <FormsClient page={mockFormsPage({ q, status })} isSuperAdmin={true} />;
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}