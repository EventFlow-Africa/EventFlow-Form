import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FormEditor from "@/components/workspace/form-editor/FormEditor";
import { getFormEditorData } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Edit form | EventFlow Forms" };

async function EditorContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getFormEditorData(id);
  if (!data) notFound();
  return <FormEditor initial={data} />;
}

export default function FormPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditorContent params={params} />
    </Suspense>
  );
}