import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FormEditor from "@/components/workspace/form-editor/FormEditor";
import { getFormEditorData } from "@/lib/workspace-data";

export const metadata: Metadata = { title: "Edit form | EventFlow Forms" };

export default async function FormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getFormEditorData(id);
  if (!data) notFound();

  return <FormEditor initial={data} />;
}