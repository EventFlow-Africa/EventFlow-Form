"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ClosedError, FormRenderer } from "@/components/editor/FormRenderer";
import { closedReason, type ClosedReason } from "@/lib/availability";
import { loadFormBySlug, type FormDraft } from "@/lib/form-store";
import { addResponse, listResponses } from "@/lib/response-store";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "closed"; form: FormDraft; reason: ClosedReason }
  | { kind: "open"; form: FormDraft };

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-10 text-center shadow-lg">
      <h1 className="font-dela text-2xl">{title}</h1>
      <p className="mt-3 text-ink/70">{body}</p>
      <Link href="https://www.eventflowafrica.com" className="mt-6 inline-block text-sm font-semibold text-indigo hover:underline">
        EventFlow
      </Link>
    </div>
  );
}

export function PublicForm() {
  const { slug } = useParams<{ slug: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const form = loadFormBySlug(slug);
    if (!form) return setState({ kind: "missing" });
    const reason = closedReason(form, listResponses(form.id).length, Date.now());
    setState(reason ? { kind: "closed", form, reason } : { kind: "open", form });
  }, [slug]);

  function save(form: FormDraft, answers: Parameters<typeof addResponse>[1]) {
    // Check again at the moment of sending, in case the limit filled up or the deadline passed meanwhile.
    const latest = loadFormBySlug(slug) ?? form;
    if (closedReason(latest, listResponses(latest.id).length, Date.now())) {
      throw new ClosedError(latest.afterSubmit.closedMessage);
    }
    addResponse(latest.id, answers);
  }

  return (
    <div className="grid min-h-screen place-items-center bg-mist px-4 py-10">
      {state.kind === "loading" && <p className="text-sm text-ink/60" aria-live="polite">Loading form</p>}
      {state.kind === "missing" && <Message title="Form not found" body="This link may be wrong, or the form has been removed." />}
      {state.kind === "closed" && <Message title={state.form.name} body={state.form.afterSubmit.closedMessage} />}
      {state.kind === "open" && (
        <div className="w-full max-w-2xl">
          <FormRenderer form={state.form} mode="live" onSubmit={(answers) => save(state.form, answers)} />
        </div>
      )}
    </div>
  );
}