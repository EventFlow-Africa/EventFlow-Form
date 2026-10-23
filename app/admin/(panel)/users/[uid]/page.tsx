import type { Metadata } from "next";
import { Suspense } from "react";
import UserDetailClient from "./UserDetailClient";
import { mockUserDetail } from "@/components/admin/mock";

export const metadata: Metadata = { title: "Admin · User", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  // SWAP LATER: const user = await getUserDetail(uid); if (!user) notFound();
  return <UserDetailClient user={mockUserDetail(uid)} />;
}

export default function Page(props: { params: Promise<{ uid: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}