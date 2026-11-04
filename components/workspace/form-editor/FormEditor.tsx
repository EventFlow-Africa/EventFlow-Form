"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, Download, ExternalLink, Eye, EyeOff, Loader2, Rocket, X } from "lucide-react";
import { exportFormResponses } from "@/lib/csv";
import { notifyError, toast } from "@/lib/toast";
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
  // The live preview panel stays open while editing, so nothing resets when you look at it.
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewOpen]);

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
          toast.error(`Fix these before publishing: ${problems.join(" ")}`);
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
          toast.success("Your form is a draft again. It's no longer accepting responses.");
        }
      } catch (err) {
        notifyError(err);
      } finally {
        setPublishing(false);
      }
    },
    [saveNow],
  );

  const live = form.status === "published";
  const showPanel = previewOpen && (tab === "edit" || tab === "settings");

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
                <button
                  type="button"
                  onClick={() => setPreviewOpen((v) => !v)}
                  aria-pressed={previewOpen}
                  className={buttonOutline}
                >
                  {previewOpen ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  {previewOpen ? "Hide preview" : "Preview"}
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
      <div className={`mt-8 ${showPanel ? "2xl:grid 2xl:grid-cols-[minmax(0,1fr)_28rem] 2xl:items-start 2xl:gap-6" : ""}`}>
      <div className="min-w-0" role="tabpanel">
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

      {/* Always-visible Preview button, so there is no scrolling back to the top */}
      {!previewOpen && (tab === "edit" || tab === "settings") && (
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="fixed bottom-6 right-6 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-[#14246b] px-6 text-base font-medium text-white shadow-xl transition hover:bg-[#0b1437] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Eye className="size-5" aria-hidden /> Preview
        </button>
      )}

      {/* Live preview: beside the editor on wide screens, a sheet over it on smaller ones */}
      {showPanel && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 2xl:hidden" onClick={() => setPreviewOpen(false)} aria-hidden />
          <aside
            aria-label="Live preview"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[36rem] flex-col bg-[#f6f8fc] shadow-2xl 2xl:inset-y-auto 2xl:z-auto 2xl:max-w-none 2xl:sticky 2xl:top-6 2xl:max-h-[calc(100vh-3rem)] 2xl:rounded-2xl 2xl:border 2xl:border-[#e3e8f0] 2xl:shadow-sm"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e3e8f0] bg-white px-5 py-3 2xl:rounded-t-2xl">
              <p className="text-base font-semibold text-[#0b1437]">Live preview</p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
                className="grid size-10 place-items-center rounded-lg text-[#5b6478] transition hover:bg-[#edf1f8] hover:text-[#0b1437]"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">
              <PreviewTab form={form} branding={caps.branding} />
            </div>
          </aside>
        </>
      )}
      </div>

    </div>
  );
}