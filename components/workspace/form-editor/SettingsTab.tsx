"use client";

import { useState } from "react";
import { Code2, Copy, Download, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { exportFormResponses } from "@/lib/csv";
import { notifyError, toast } from "@/lib/toast";
import type { FormDoc, FormResponse } from "@/lib/form-types";
import type { Capabilities } from "@/lib/plans";
import { deleteAllResponses, updateFormSlug } from "@/lib/workspace-client";
import AfterSubmitFields from "./AfterSubmitFields";
import { SelectBox, TextArea, TextInput, UpgradeNote, buttonOutline, buttonPrimary } from "./controls";
import ShareLinkCard from "./ShareLinkCard";

type Props = {
  form: FormDoc;
  update: (fn: (f: FormDoc) => FormDoc) => void;
  responses: FormResponse[];
  caps: Capabilities;
  emailProviderConnected: boolean;
  publishing: boolean;
  onSetPublished: (next: boolean) => void;
  onResponsesDeleted: () => void;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const cleanSlug = (v: string) => v.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-[#e3e8f0] py-10 first:border-t-0 first:pt-0 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[#0b1437]">{title}</h2>
        {description && <p className="mt-2 text-sm text-[#5b6478]">{description}</p>}
      </div>
      <div className="max-w-2xl space-y-6">{children}</div>
    </section>
  );
}

export default function SettingsTab({
  form,
  update,
  responses,
  caps,
  emailProviderConnected,
  publishing,
  onSetPublished,
  onResponsesDeleted,
}: Props) {
  const live = form.status === "published";
  const [slug, setSlug] = useState(form.slug);
  const [slugBusy, setSlugBusy] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const say = (kind: "ok" | "error", text: string) => (kind === "ok" ? toast.success(text) : toast.error(text));
  const slugValid = SLUG_RE.test(slug) && slug.length >= 3 && slug.length <= 60;

  const copy = async (value: string, done = "Copied.") => {
    try {
      await navigator.clipboard.writeText(value);
      say("ok", done);
    } catch {
      say("error", "Couldn't copy automatically. Select the text and copy it manually.");
    }
  };

  const saveSlug = async () => {
    if (!slugValid) {
      toast.error("Use 3–60 letters, numbers and single hyphens.");
      return;
    }
    setSlugBusy(true);
    try {
      const res = await updateFormSlug(form.id, slug);
      update((f) => ({ ...f, slug: res.slug, publicUrl: res.publicUrl }));
      setSlug(res.slug);
      say("ok", "Link updated. Anyone using the old link will need the new one.");
    } catch (err) {
      notifyError(err, "Couldn't update the link.");
    } finally {
      setSlugBusy(false);
    }
  };

  const embedCode = `<iframe src="${form.publicUrl}" width="100%" height="700" style="border:0;" title="${(form.title || "Form").replace(/"/g, "&quot;")}" loading="lazy"></iframe>`;

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteAllResponses(form.id);
      onResponsesDeleted();
      setDeleteOpen(false);
      say("ok", "All responses were deleted.");
    } catch (err) {
      notifyError(err, "Couldn't delete the responses.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <Section title="General" description="Basic information about this form.">
        <TextInput label="Form name" value={form.title} onChange={(e) => update((f) => ({ ...f, title: e.target.value }))} />
        <TextArea
          label="Description"
          value={form.description}
          onChange={(e) => update((f) => ({ ...f, description: e.target.value }))}
        />

        <div>
          <SelectBox
            label="Status"
            value={live ? "published" : "draft"}
            disabled={publishing}
            onChange={(e) => onSetPublished(e.target.value === "published")}
          >
            <option value="draft">Draft — not accepting responses</option>
            <option value="published">Published — accepting responses</option>
          </SelectBox>
          <p className="mt-1.5 text-xs text-[#5b6478]" suppressHydrationWarning>
            Created {when(form.createdAt)} · Updated {when(form.updatedAt)}
          </p>
        </div>

        <div>
          <label htmlFor="slug" className="mb-2 block text-sm font-medium text-[#0b1437]">
            Public link
          </label>
          <div className="flex flex-wrap gap-3">
            <div className="flex min-w-0 flex-1 items-center rounded-xl border border-[#e3e8f0] bg-white shadow-sm focus-within:border-[#14246b] focus-within:ring-2 focus-within:ring-[#14246b]/10">
              <span className="pl-4 text-[15px] text-[#5b6478]">/f/</span>
              <input
                id="slug"
                value={slug}
                onChange={(e) => {
                  setSlug(cleanSlug(e.target.value));
                }}
                className="h-12 w-full min-w-0 rounded-xl bg-transparent px-1 pr-4 text-[15px] text-[#0b1437] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={saveSlug}
              disabled={slugBusy || slug === form.slug || !slug}
              className={`${buttonOutline} h-12`}
            >
              {slugBusy ? "Updating…" : "Update link"}
            </button>
          </div>
        </div>
      </Section>

      <Section title="After someone submits" description="Show a message, send people to a URL, or route them based on their answers.">
        <AfterSubmitFields form={form} update={update} caps={caps} emailProviderConnected={emailProviderConnected} />
        <TextInput
          label="Closed-form message"
          hint="Shown when someone opens the link while the form is a draft."
          value={form.closedMessage}
          onChange={(e) => update((f) => ({ ...f, closedMessage: e.target.value }))}
        />
      </Section>

      <Section
        title="Sharing"
        description={live ? "Share this link or QR code anywhere. It works on every plan." : "Publish the form to make the link and QR code work."}
      >
        <ShareLinkCard form={form} />

        <div>
          <button type="button" onClick={() => setEmbedOpen(true)} disabled={!live || !caps.embed} className={buttonOutline}>
            <Code2 className="size-4" aria-hidden /> Embed form
          </button>
          {!caps.embed && (
            <div className="mt-3">
              <UpgradeNote plan="Creator" />
            </div>
          )}
        </div>
      </Section>

      <Section title="Responses" description={`${responses.length} ${responses.length === 1 ? "response" : "responses"} collected.`}>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => exportFormResponses(form, responses)} disabled={responses.length === 0} className={buttonOutline}>
            <Download className="size-4" aria-hidden /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            disabled={responses.length === 0}
            className={`${buttonOutline} text-red-600 hover:border-red-300`}
          >
            <Trash2 className="size-4" aria-hidden /> Delete all responses
          </button>
        </div>
      </Section>

      {embedOpen && (
        <Modal
          title="Embed this form"
          description="Paste this code into your website where you want the form to appear."
          onClose={() => setEmbedOpen(false)}
          maxWidth="max-w-2xl"
        >
          <label htmlFor="embed-code" className="sr-only">
            Embed code
          </label>
          <textarea
            id="embed-code"
            readOnly
            rows={4}
            value={embedCode}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full resize-none rounded-xl border border-[#e3e8f0] bg-[#f7f9fd] p-4 font-mono text-[13px] text-[#0b1437] outline-none"
          />
          <button type="button" onClick={() => copy(embedCode, "Embed code copied.")} className={`${buttonPrimary} mt-4`}>
            <Copy className="size-4" aria-hidden /> Copy code
          </button>
        </Modal>
      )}

      {deleteOpen && (
        <Modal
          title="Delete all responses?"
          description={`This permanently deletes ${responses.length} ${responses.length === 1 ? "response" : "responses"}. You can export them first. This can't be undone.`}
          onClose={() => setDeleteOpen(false)}
        >
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => exportFormResponses(form, responses)} className={buttonOutline}>
              <Download className="size-4" aria-hidden /> Export first
            </button>
            <button type="button" onClick={() => setDeleteOpen(false)} className={buttonOutline}>
              Keep them
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={deleting}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? "Deleting…" : "Delete all"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}