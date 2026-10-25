import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AcceptClient from "./AcceptClient";
import { getAdminContext } from "@/lib/admin";
import { getAdminSession as getSession } from "@/lib/admin-session";

export const metadata: Metadata = { title: "Admin invitation", robots: { index: false, follow: false } };

async function Content({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const safeToken = /^[A-Za-z0-9_-]{20,64}$/.test(token) ? token : "";

  // Not signed in: sign in first, then come straight back to this page.
  const session = await getSession();
  if (!session) {
    const back = `/admin/accept${safeToken ? `?token=${safeToken}` : ""}`;
    redirect(`/admin/login?next=${encodeURIComponent(back)}`);
  }
  if (await getAdminContext()) redirect("/admin");

  return <AcceptClient token={safeToken} />;
}

export default function Page(props: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}