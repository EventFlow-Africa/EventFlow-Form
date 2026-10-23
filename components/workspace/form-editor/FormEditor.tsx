"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, Download, ExternalLink, Eye, Loader2, Rocket, X } from "lucide-react";
import { exportFormResponses } from "@/lib/csv";
import { validateForPublish, type FormDoc, type FormResponse } from "@/lib/form-types";
import { capabilitiesFor } from "@/lib/plans";
import { publishForm, saveForm, unpublishForm } from "@/lib/workspace-client";
import type { FormEditorData } from "@/lib/workspace-data";
import { buttonOutline, buttonPrimary } from "./controls";
import EditTab from "./EditTab";
import PreviewTab from "./PreviewTab";
import ResponsesTab from "./ResponsesTab";
import SettingsTab from "./SettingsTab";

const TABS = [
  { id: "edit", label: "Edit" },
  { id: "preview", label: "Preview" },
  { id: "responses", label: "Responses" },
  { id: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];
type SaveState = "saved" | "saving" | "error";
type Notice = { kind: "ok" | "error"; title: string; items?: string[]; link?: string };

export default function FormEditor({ initial }: { initial: FormEditorData }) {
  const caps = capabilitiesFor(initial.planId);

  const [form, setForm] = useState<FormDoc>(initial.form);
  const [responses, setResponses] = useState<FormResponse[]>(initial.responses);
  // Opens on the tab named in the link, e.g. /dashboard/forms/<id>?tab=responses
  const startTab = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === startTab)?.id ?? "edit");
  const [selectedId, setSelectedId] = useState<string | null>(initial.form.fields[0]?.id ?? null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  /* ----- autosave: waits a moment after the last change, one save at a time ----- */
  const formRef = useRef(form);
  formRef.current = form;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));

  const saveNow = useCallback((): Promise<boolean> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = undefined;
    }
    setSaveState("saving");
    const run = async () => {
      try {
        await saveForm(formRef.current);
        return true;
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Couldn't save.");
        return false;
      }
    };
    const next = chain.current.then(run);
    chain.current = next;
    next.then((ok) => {
      if (chain.current === next) setSaveState(ok ? "saved" : "error");
    });
    return next;
  }, []);

  const update = useCallback(
    (fn: (f: FormDoc) => FormDoc) => {
      setForm(fn);
      setSaveState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveNow(), 700);
    },
    [saveNow],
  );

  // Warn before leaving with unsaved changes; try to save when leaving the page in the app.
  useEffect(() => {
    if (saveState === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        saveForm(formRef.current).catch(() => {});
      }
    },
    [],
  );

  /* ----- publish / unpublish ----- */
  const setPublished = useCallback(
    async (next: boolean) => {
      setNotice(null);
      if (next) {
        const problems = validateForPublish(formRef.current);
        if (problems.length) {
          setNotice({ kind: "error", title: "Fix these before publishing", items: problems });
          return;
        }
      }
      setPublishing(true);
      try {
        const saved = await saveNow();
        if (!saved) throw new Error("Your latest changes couldn't be saved, so nothing was changed. Try again.");

        if (next) {
          const { publicUrl } = await publishForm(formRef.current.id);
          setForm((f) => ({ ...f, status: "published", publicUrl }));
          setNotice({ kind: "ok", title: "Your form is live.", link: publicUrl });
        } else {
          await unpublishForm(formRef.current.id);
          setForm((f) => ({ ...f, status: "draft" }));
          setNotice({ kind: "ok", title: "Your form is a draft again. It's no longer accepting responses." });
        }
      } catch (err) {
        setNotice({ kind: "error", title: err instanceof Error ? err.message : "Something went wrong. Please try again." });
      } finally {
        setPublishing(false);
      }
    },
    [saveNow],
  );

  const live = form.status === "published";

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link
          href="/dashboard/forms"
          aria-label="Back to all forms"
          className="grid size-10 place-items-center rounded-lg text-[#0b1437] transition hover:bg-white"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="min-w-0 max-w-[40ch] truncate text-2xl font-semibold tracking-tight text-[#0b1437]">
          {form.title || "Untitled form"}
        </h1>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${
            live ? "bg-emerald-50 text-emerald-700" : "bg-[#edf1f8] text-[#5b6478]"
          }`}
        >
          <span className={`size-1.5 rounded-full ${live ? "bg-emerald-600" : "bg-[#5b6478]"}`} aria-hidden />
          {live ? "Published" : "Draft"}
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="flex items-center gap-1.5 text-sm text-[#5b6478]">
            {saveState === "saved" && (
              <>
                <Check className="size-4" aria-hidden /> Saved
              </>
            )}
            {saveState === "saving" && (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
              </>
            )}
            {saveState === "error" && (
              <span className="flex items-center gap-1.5 text-red-600" title={saveError}>
                <AlertCircle className="size-4" aria-hidden /> Couldn&apos;t save ·{" "}
                <button type="button" onClick={() => void saveNow()} className="font-medium underline">
                  Retry
                </button>
              </span>
            )}
          </p>

          {tab === "responses" ? (
            <button
              type="button"
              onClick={() => exportFormResponses(form, responses)}
              disabled={responses.length === 0}
              className={buttonPrimary}
            >
              <Download className="size-4" aria-hidden /> Export CSV
            </button>
          ) : (
            <>
              {tab !== "preview" && (
                <button type="button" onClick={() => setTab("preview")} className={buttonOutline}>
                  <Eye className="size-4" aria-hidden /> Preview
                </button>
              )}
              {live ? (
                <a href={form.publicUrl} target="_blank" rel="noopener noreferrer" className={buttonPrimary}>
                  <ExternalLink className="size-4" aria-hidden /> View live form
                </a>
              ) : (
                <button type="button" onClick={() => setPublished(true)} disabled={publishing} className={buttonPrimary}>
                  <Rocket className="size-4" aria-hidden /> {publishing ? "Publishing…" : "Publish"}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Form sections" className="mt-4 flex gap-1 overflow-x-auto border-b border-[#e3e8f0]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-base transition ${
              tab === t.id
                ? "border-[#14246b] font-medium text-[#0b1437]"
                : "border-transparent text-[#5b6478] hover:text-[#0b1437]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Publish result */}
      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mt-5 flex items-start justify-between gap-4 rounded-xl border px-5 py-4 ${
            notice.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <div>
            <p className="font-semibold">{notice.title}</p>
            {notice.items && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm">
                {notice.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
            {notice.link && (
              <p className="mt-2 text-sm">
                <a href={notice.link} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                  Open live form
                </a>
                {" · "}
                <button type="button" onClick={() => navigator.clipboard.writeText(notice.link!)} className="font-medium underline">
                  Copy link
                </button>
              </p>
            )}
          </div>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="shrink-0 opacity-70 hover:opacity-100">
            <X className="size-5" />
          </button>
        </div>
      )}

      {/* Content */}
      <div className="mt-8" role="tabpanel">
        {tab === "edit" && (
          <EditTab
            form={form}
            update={update}
            caps={caps}
            emailProviderConnected={initial.emailProviderConnected}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
          />
        )}
        {tab === "preview" && <PreviewTab form={form} branding={caps.branding} />}
        {tab === "responses" && <ResponsesTab form={form} responses={responses} />}
        {tab === "settings" && (
          <SettingsTab
            form={form}
            update={update}
            responses={responses}
            caps={caps}
            emailProviderConnected={initial.emailProviderConnected}
            publishing={publishing}
            onSetPublished={setPublished}
            onResponsesDeleted={() => setResponses([])}
          />
        )}
      </div>
    </div>
  );
}