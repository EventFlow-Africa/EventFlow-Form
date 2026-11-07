"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Code2, Copy, Download, ImagePlus, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { exportFormResponses } from "@/lib/csv";
import { notifyError, toast } from "@/lib/toast";
import { type Availability, type FormDoc, type FormResponse } from "@/lib/form-types";
import type { Capabilities } from "@/lib/plans";
import { prepareMedia } from "@/lib/image-resize";
import { deleteAllResponses, removeFormMedia, updateFormSlug, uploadFormMedia } from "@/lib/workspace-client";
import AfterSubmitFields from "./AfterSubmitFields";
import { SelectBox, Switch, TextArea, TextInput, UpgradeNote, buttonOutline, buttonPrimary } from "./controls";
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
/** An ISO time as the value a "datetime-local" box wants, in the person's own time zone. */
const toLocalInput = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : "");

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** One collapsible group of settings. Only the title shows until it is opened. */
function Section({
  title,
  description,
  open,
  onToggle,
  children,
}: {
  title: string;
  description?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const id = `settings-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white shadow-sm">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-button`}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#f7f9fd] sm:px-6 sm:py-5"
        >
          <span className="min-w-0">
            <span className="block text-lg font-semibold tracking-tight text-[#0b1437]">{title}</span>
            {description && <span className="mt-1 block text-sm font-normal text-[#5b6478]">{description}</span>}
          </span>
          <ChevronDown className={`size-5 shrink-0 text-[#5b6478] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </h2>
      {open && (
        <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-button`} className="space-y-6 border-t border-[#e3e8f0] px-5 py-6 sm:px-6">
          {children}
        </div>
      )}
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
  // One group is open at a time. General starts open; click a title to open it, click again to close it.
  const [openSection, setOpenSection] = useState<string | null>("General");
  const sec = (title: string) => ({ open: openSection === title, onToggle: () => setOpenSection((cur) => (cur === title ? null : title)) });
  // Other parts of the page can ask for a group to open (for example "change the link name").
  useEffect(() => {
    const onOpen = (e: Event) => {
      const name = (e as CustomEvent<string>).detail;
      if (typeof name === "string") setOpenSection(name);
    };
    window.addEventListener("ef-open-section", onOpen);
    return () => window.removeEventListener("ef-open-section", onOpen);
  }, []);
  // Link preview: what shows when the link is shared in chat apps.
  const shareFile = useRef<HTMLInputElement>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const setShare = (patch: Partial<Pick<FormDoc, "shareTitle" | "shareDescription" | "shareImageUrl">>) =>
    update((f) => ({ ...f, ...patch }));
  const previewImage = form.shareImageUrl || form.headerImageUrl || form.logoUrl;
  const previewTitle = form.shareTitle.trim() || form.title || "Untitled form";
  const previewText = form.shareDescription.trim() || form.description;
  const previewHost = (() => {
    try {
      return new URL(form.publicUrl).host;
    } catch {
      return "forms.eventflowafrica.com";
    }
  })();
  const chooseShareImage = async (file: File | undefined) => {
    if (!file) return;
    setShareBusy(true);
    try {
      const blob = await prepareMedia(file, "share");
      const { url } = await uploadFormMedia(form.id, "share", blob);
      setShare({ shareImageUrl: url });
      toast.success("Picture added.");
    } catch (err) {
      notifyError(err, "Couldn't add that picture.");
    } finally {
      setShareBusy(false);
      if (shareFile.current) shareFile.current.value = "";
    }
  };
  const removeShareImage = async () => {
    setShareBusy(true);
    try {
      await removeFormMedia(form.id, "share");
      setShare({ shareImageUrl: "" });
    } catch (err) {
      notifyError(err, "Couldn't remove the picture.");
    } finally {
      setShareBusy(false);
    }
  };

  const [slug, setSlug] = useState(form.slug);
  const [slugBusy, setSlugBusy] = useState(false);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [embedKind, setEmbedKind] = useState<"iframe" | "script" | "popup" | "link">("iframe");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const av = form.availability;
  const [scheduleOn, setScheduleOn] = useState(!!(av.opensAt || av.closesAt));
  const setAvailability = (patch: Partial<Availability>) =>
    update((f) => ({ ...f, availability: { ...f.availability, ...patch } }));
  const [notifyText, setNotifyText] = useState(form.notifications.emails.join(", "));
  const setNotify = (patch: Partial<FormDoc["notifications"]>) =>
    update((f) => ({ ...f, notifications: { ...f.notifications, ...patch } }));
  const validNotify = form.notifications.emails.filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e));
  const hasEmailQuestion = form.fields.some((f) => f.type === "email");
  const emailRequired = form.fields.some((f) => f.type === "email" && f.required);
  const badWindow = !!(av.opensAt && av.closesAt && Date.parse(av.closesAt) <= Date.parse(av.opensAt));
  const dateCls =
    "h-12 w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-[15px] text-[#0b1437] shadow-sm outline-none focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";
  const choices: { on: boolean; title: string; text: string; disabled?: boolean; pick: () => void }[] = [
    {
      on: !av.onePerPerson,
      title: "Anyone, as many times as they like",
      text: "People can fill in the form again and again. Best for feedback, enquiries and orders.",
      pick: () => setAvailability({ onePerPerson: false }),
    },
    {
      on: av.onePerPerson,
      title: "One response per person",
      text: "Each email address can respond once. A second try is refused with a message. Best for registrations, votes and applications.",
      disabled: !hasEmailQuestion,
      pick: () => setAvailability({ onePerPerson: true }),
    },
  ];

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

  const escAttr = (v: string) => v.replace(/"/g, "&quot;");
  const appOrigin = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const EMBED: Record<typeof embedKind, { tab: string; help: string; code: string }> = {
    iframe: {
      tab: "iFrame",
      help: "The simplest way. Paste it where you want the form to appear. The height is fixed, so change 700 if you need more room.",
      code: `<iframe src="${form.publicUrl}" width="100%" height="700" style="border:0;" title="${escAttr(form.title || "Form")}" loading="lazy"></iframe>`,
    },
    script: {
      tab: "JavaScript",
      help: "The form grows and shrinks to fit its questions, so there is no scrollbar inside the page.",
      code: `<div data-eventflow-form="${form.publicUrl}"></div>\n<script src="${appOrigin}/embed.js" async></script>`,
    },
    popup: {
      tab: "Pop-up",
      help: "A button that opens the form in a pop-up window over your page. Change the button's text and style as you like.",
      code: `<button type="button" data-eventflow-popup="${form.publicUrl}">${escAttr(form.submitText && form.submitText !== "Submit" ? form.submitText : "Open the form")}</button>\n<script src="${appOrigin}/embed.js" async></script>`,
    },
    link: {
      tab: "Link",
      help: "A plain link you can put in any text, button or email.",
      code: `<a href="${form.publicUrl}" target="_blank" rel="noopener">${escAttr(form.title || "Fill in the form")}</a>`,
    },
  };
  const embedCode = EMBED[embedKind].code;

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
    <div className="space-y-4">
      <Section title="General" description="Basic information about this form." {...sec("General")}>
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

      <Section title="After someone submits" description="Show a message, send people to a URL, or route them based on their answers." {...sec("After someone submits")}>
        <AfterSubmitFields form={form} update={update} caps={caps} emailProviderConnected={emailProviderConnected} />
        <TextInput
          label="Closed-form message"
          hint="Shown when someone opens the link while the form is a draft, or after its closing time."
          value={form.closedMessage}
          onChange={(e) => update((f) => ({ ...f, closedMessage: e.target.value }))}
        />
      </Section>

      <Section
        title="Availability"
        description="Choose when people can respond, and how many times each person can respond."
        {...sec("Availability")}
      >
        <div>
          <Switch
            label="Only accept responses between certain dates"
            checked={scheduleOn}
            onChange={(v) => {
              setScheduleOn(v);
              if (!v) setAvailability({ opensAt: "", closesAt: "" });
            }}
            hint="Outside these times the form shows that it is closed, even while it is published."
          />
          {scheduleOn && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="opens-at" className="mb-2 block text-sm font-medium text-[#0b1437]">
                  Opens
                </label>
                <input
                  id="opens-at"
                  type="datetime-local"
                  suppressHydrationWarning
                  value={toLocalInput(av.opensAt)}
                  onChange={(e) => setAvailability({ opensAt: fromLocalInput(e.target.value) })}
                  className={dateCls}
                />
              </div>
              <div>
                <label htmlFor="closes-at" className="mb-2 block text-sm font-medium text-[#0b1437]">
                  Closes
                </label>
                <input
                  id="closes-at"
                  type="datetime-local"
                  suppressHydrationWarning
                  value={toLocalInput(av.closesAt)}
                  onChange={(e) => setAvailability({ closesAt: fromLocalInput(e.target.value) })}
                  className={dateCls}
                />
              </div>
              {badWindow && (
                <p role="alert" className="text-sm text-red-600 sm:col-span-2">
                  The closing time must be after the opening time.
                </p>
              )}
              <p className="text-xs text-[#5b6478] sm:col-span-2">
                Leave one empty if you only need a start or an end. Times use your device&apos;s time zone.
              </p>
            </div>
          )}
        </div>

        <div role="radiogroup" aria-label="How many times one person can respond" className="space-y-2">
          {choices.map((c) => (
            <button
              key={c.title}
              type="button"
              role="radio"
              aria-checked={c.on}
              disabled={c.disabled}
              onClick={c.pick}
              className={`block w-full rounded-xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                c.on ? "border-[#2a55d4] bg-[#e3ebfb]" : "border-[#e3e8f0] bg-white hover:border-[#14246b]"
              }`}
            >
              <span className="block text-[15px] font-medium text-[#0b1437]">{c.title}</span>
              <span className="mt-1 block text-sm text-[#5b6478]">{c.text}</span>
            </button>
          ))}
          {!hasEmailQuestion ? (
            <p className="text-xs text-[#5b6478]">Add an Email question to the form to use &ldquo;One response per person&rdquo;.</p>
          ) : av.onePerPerson && !emailRequired ? (
            <p className="text-xs text-[#b45309]">Make the Email question required, so everyone can be recognised.</p>
          ) : null}
        </div>
      </Section>

      <Section
        title="Notifications"
        description="Get an email when someone submits this form. Free on every plan."
        {...sec("Notifications")}
      >
        <Switch
          label="Email me when someone submits"
          checked={form.notifications.enabled}
          onChange={(v) => setNotify({ enabled: v })}
          hint="Off by default. Each email lists the person's answers."
        />
        {form.notifications.enabled && (
          <div>
            <TextArea
              label="Send notifications to"
              placeholder="you@example.com, team@example.com"
              value={notifyText}
              onChange={(e) => {
                setNotifyText(e.target.value);
                setNotify({ emails: e.target.value.split(/[\s,;]+/).filter(Boolean).slice(0, 5) });
              }}
              hint="Use your own email, a team member's, or several, separated by commas. Up to 5 addresses."
            />
            {validNotify.length === 0 && (
              <p className="mt-2 text-xs text-[#b45309]">Add at least one valid email address, or no notification will be sent.</p>
            )}
          </div>
        )}
      </Section>

      <Section
        title="Sharing"
        description={live ? "Share this link or QR code anywhere. It works on every plan." : "Publish the form to make the link and QR code work."}
        {...sec("Sharing")}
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

      <Section
        title="Link preview"
        description="The title, text and picture people see when you share the link on WhatsApp, Facebook and other apps."
        {...sec("Link preview")}
      >
        <div>
          <TextInput
            label="Title"
            value={form.shareTitle}
            placeholder={form.title || "Untitled form"}
            onChange={(e) => setShare({ shareTitle: e.target.value.slice(0, 70) })}
          />
          <p className="mt-1.5 text-xs text-[#5b6478]">Leave it empty to use your form name. {form.shareTitle.length}/70</p>
        </div>

        <div>
          <TextArea
            label="Description"
            value={form.shareDescription}
            placeholder={form.description || "A short line that tells people what this form is for"}
            onChange={(e) => setShare({ shareDescription: e.target.value.slice(0, 160) })}
          />
          <p className="mt-1.5 text-xs text-[#5b6478]">Leave it empty to use your form description. {form.shareDescription.length}/160</p>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-[#0b1437]">Picture</p>
          <input
            ref={shareFile}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void chooseShareImage(e.target.files?.[0])}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => shareFile.current?.click()} disabled={shareBusy} className={buttonOutline}>
              <ImagePlus className="size-4" aria-hidden /> {shareBusy ? "Working…" : form.shareImageUrl ? "Change picture" : "Add a picture"}
            </button>
            {form.shareImageUrl && (
              <button type="button" onClick={removeShareImage} disabled={shareBusy} className="text-sm font-medium text-[#14246b] hover:underline">
                Remove
              </button>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[#5b6478]">
            Best size is 1200 × 630 (wide). PNG, JPG or WebP. With no picture, your header image or logo is used.
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-[#0b1437]">How it will look</p>
          <div className="max-w-sm overflow-hidden rounded-xl border border-[#e3e8f0] bg-white shadow-sm">
            {previewImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewImage} alt="" className="aspect-[1.91/1] w-full bg-[#f6f8fc] object-cover" />
            ) : (
              <div className="grid aspect-[1.91/1] w-full place-items-center bg-[#f6f8fc] text-xs text-[#5b6478]">No picture</div>
            )}
            <div className="space-y-0.5 px-4 py-3">
              <p className="text-xs uppercase tracking-wide text-[#5b6478]">{previewHost}</p>
              <p className="line-clamp-2 text-[15px] font-semibold text-[#0b1437]">{previewTitle}</p>
              {previewText && <p className="line-clamp-2 text-sm text-[#5b6478]">{previewText}</p>}
            </div>
          </div>
          <p className="mt-2 text-xs text-[#5b6478]">
            Changes are saved with your form. Apps remember a link after it has been shared, so a link you already sent may keep its old
            preview for a while.
          </p>
        </div>
      </Section>

      <Section title="Responses" description={`${responses.length} ${responses.length === 1 ? "response" : "responses"} collected.`} {...sec("Responses")}>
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
          <div role="tablist" aria-label="Embed type" className="mb-4 flex flex-wrap gap-2">
            {(Object.keys(EMBED) as (keyof typeof EMBED)[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={embedKind === k}
                onClick={() => setEmbedKind(k)}
                className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                  embedKind === k
                    ? "border-[#14246b] bg-[#14246b] text-white"
                    : "border-[#e3e8f0] bg-white text-[#0b1437] hover:border-[#14246b]"
                }`}
              >
                {EMBED[k].tab}
              </button>
            ))}
          </div>
          <p className="mb-3 text-sm text-[#5b6478]">{EMBED[embedKind].help}</p>
          <label htmlFor="embed-code" className="sr-only">
            Embed code
          </label>
          <textarea
            id="embed-code"
            readOnly
            rows={5}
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