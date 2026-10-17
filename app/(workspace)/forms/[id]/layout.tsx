import { Suspense } from "react";
import { EditorFrame } from "@/components/editor/EditorFrame";
import { EditorSkeleton, FormProvider } from "@/components/editor/FormProvider";

// The form id is read on the client (useParams), so nothing here waits on request data.
export default function FormLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <FormProvider>
        <EditorFrame>{children}</EditorFrame>
      </FormProvider>
    </Suspense>
  );
}