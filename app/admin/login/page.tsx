import type { Metadata } from "next";
import { Suspense } from "react";
import AdminLoginClient from "./AdminLoginClient";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

async function Content({ searchParams }: { searchParams: Promise<{ reauth?: string; next?: string }> }) {
  const { reauth, next } = await searchParams;
  // Only allow redirects inside /admin, so ?next= can't be used to send people elsewhere.
  const safeNext = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  return <AdminLoginClient reauth={reauth === "1"} next={safeNext} />;
}

export default function Page(props: { searchParams: Promise<{ reauth?: string; next?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}