import { Suspense } from "react";
import type { Metadata } from "next";
import UnsubscribeButton from "@/components/forms/UnsubscribeButton";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function Content({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <UnsubscribeButton token={token} />;
}

export default function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f8fc] p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl ring-1 ring-black/5">
        <Suspense fallback={null}>
          <Content params={params} />
        </Suspense>
      </div>
    </main>
  );
}