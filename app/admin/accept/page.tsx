import type { Metadata } from "next";
import { Suspense } from "react";
import AcceptClient from "./AcceptClient";

export const metadata: Metadata = { title: "Admin invitation", robots: { index: false, follow: false } };

async function Content({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  // SWAP LATER: if there is no session, redirect to /admin/login?next=/admin/accept?token=...
  return <AcceptClient token={token} />;
}

export default function Page(props: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}