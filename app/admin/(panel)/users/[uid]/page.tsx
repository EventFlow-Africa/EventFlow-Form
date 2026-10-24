import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import UserDetailClient from "./UserDetailClient";
import { requireAdmin } from "@/lib/admin";
import { getUserDetail } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Admin · User", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ uid: string }> }) {
  await requireAdmin();
  const { uid } = await params;
  const user = await getUserDetail(uid);
  if (!user) notFound();
  return <UserDetailClient user={user} />;
}

export default function Page(props: { params: Promise<{ uid: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-[#5b6478]">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}