import { Suspense } from "react";
import { PublicForm } from "@/components/public/PublicForm";

export const metadata = { title: "Form | EventFlow Forms" };

// The slug is read on the client (useParams), so the page itself waits on nothing.
export default function PublicFormPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-mist" />}>
      <PublicForm />
    </Suspense>
  );
}