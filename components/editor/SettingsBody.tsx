"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Copy, Download, ExternalLink, MessageCircle, Share2, Trash2 } from "lucide-react";
import { CLOSED_LABEL, closedReason } from "@/lib/availability";
import { exportResponsesCsv } from "@/lib/csv";
import { deleteForm, isSlugTaken } from "@/lib/form-store";
import { deleteAllResponses, listResponses } from "@/lib/response-store";
import { useFormEditor } from "./FormProvider";
import { AfterPanel } from "./Inspector";
import { BrandFields } from "./BrandFields";
import { LimitsFields } from "./LimitsFields";
import { EmbedCard, QrCard } from "./ShareExtras";
import { Labeled, inputClass } from "./ui";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-black/[0.08] py-8 first:border-t-0 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="font-dela text-lg">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/60">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

const btn = "inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 py-2.5 text-sm font-semibold transition hover:border-ink disabled:opacity-40 disabled:hover:border-black/[0.08]";

export function SettingsBody() {
  const router = useRouter();
  const { form, update, togglePublish } = useFormEditor();
  const [origin, setOrigin] = useState("");
  const [slug, setSlug] = useState(form.slug);
  const [slugMsg, setSlugMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [statusError, setStatusError] = useState("");
  const [copied, setCopied] = useState(false);
  const [count, setCount] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    setOrigin(window.location.origin);
    setCount(listResponses(form.id).length);
    setNow(Date.now());
  }, [form.id]);

  const published = form.status === "published";
  const link = `${origin}/f/${form.slug}`;
  const reason = now ? closedReason(form, count, now) : null;
  const sharingNote = !published
    ? "Publish the form to make this link work."
    : reason
      ? `Closed right now because ${CLOSED_LABEL[reason]}.`
      : "Anyone with this link can fill in your form.";

  function onStatus(next: string) {
    if ((next === "published") === published) return;
    setStatusError(togglePublish() ?? "");
  }

  function updateLink() {
    const s = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) || s.length < 3 || s.length > 60) {
      return setSlugMsg({ ok: false, text: "Use 3 to 60 lowercase letters, numbers and single hyphens." });
    }
    if (isSlugTaken(s, form.id)) return setSlugMsg({ ok: false, text: "That link is already used by another form." });
    update({ slug: s });
    setSlug(s);
    setSlugMsg({ ok: true, text: "Link updated. The old link no longer works." });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: form.name, url: link }); } catch {}
    } else {
      copy();
    }
  }

  return (
    <div className="bg-white px-4 py-4 sm:px-8 lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-4xl">
        <Section title="General" description="Basic information about this form.">
          <Labeled label="Form name">
            <input className={inputClass} value={form.name} onChange={(e) => update({ name: e.target.value })} />
          </Labeled>
          <Labeled label="Description">
            <textarea className={`${inputClass} resize-none`} rows={3} value={form.description} onChange={(e) => update({ description: e.target.value })} />
          </Labeled>
          <Labeled label="Status">
            <select className={inputClass} value={form.status} onChange={(e) => onStatus(e.target.value)}>
              <option value="draft">Draft: not accepting responses</option>
              <option value="published">Published: accepting responses</option>
            </select>
          </Labeled>
          {statusError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{statusError}</p>}
          <div>
            <span className="mb-1.5 block text-sm font-medium">Public link</span>
            <div className="flex gap-2">
              <div className="flex min-w-0 flex-1 items-center rounded-xl border border-black/[0.12] bg-white focus-within:border-indigo focus-within:ring-4 focus-within:ring-indigo/10">
                <span className="pl-3.5 text-sm text-ink/50">/f/</span>
                <input aria-label="Public link" value={slug} onChange={(e) => { setSlug(e.target.value); setSlugMsg(null); }} className="min-w-0 flex-1 bg-transparent py-2.5 pr-3.5 text-sm outline-none" />
              </div>
              <button type="button" onClick={updateLink} disabled={slug.trim() === form.slug} className={btn}>Update link</button>
            </div>
            {slugMsg && <p role={slugMsg.ok ? "status" : "alert"} className={`mt-1.5 text-sm ${slugMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{slugMsg.text}</p>}
          </div>
        </Section>

        <Section title="After someone submits" description="Show a message or send people to a link.">
          <AfterPanel />
          <Labeled label="Closed-form message" hint="Shown when the form is a draft and someone opens its link.">
            <input className={inputClass} value={form.afterSubmit.closedMessage} onChange={(e) => update({ afterSubmit: { ...form.afterSubmit, closedMessage: e.target.value } })} />
          </Labeled>
        </Section>

        <Section title="Limits and dates" description="Close the form automatically when it fills up or a deadline passes.">
          <LimitsFields count={count} now={now} />
        </Section>

        <Section title="Branding" description="Add your logo and colour to the public form.">
          <BrandFields />
        </Section>

        <Section title="Sharing" description={sharingNote}>
          <div className="flex gap-2">
            <input readOnly aria-label="Form link" value={link} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} font-mono text-xs`} />
            <button type="button" onClick={copy} className={btn}><Copy className="size-4" /> {copied ? "Copied" : "Copy link"}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {published ? (
              <a href={link} target="_blank" rel="noopener noreferrer" className={btn}><ExternalLink className="size-4" /> Open live form</a>
            ) : (
              <button type="button" disabled className={btn}><ExternalLink className="size-4" /> Open live form</button>
            )}
            <button type="button" onClick={share} disabled={!published} className={btn}><Share2 className="size-4" /> Share form</button>
            {published ? (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${form.name}: ${link}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={btn}
              >
                <MessageCircle className="size-4" /> Share on WhatsApp
              </a>
            ) : (
              <button type="button" disabled className={btn}><MessageCircle className="size-4" /> Share on WhatsApp</button>
            )}
          </div>
          <QrCard link={origin ? link : ""} slug={form.slug} enabled={published} />
          <EmbedCard link={origin ? link : ""} title={form.name} enabled={published} />
        </Section>

        <Section title="Responses" description={`${count} ${count === 1 ? "response" : "responses"} collected.`}>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={count === 0} onClick={() => exportResponsesCsv(form, listResponses(form.id))} className={btn}><Download className="size-4" /> Export CSV</button>
            <button
              type="button"
              disabled={count === 0}
              onClick={() => {
                if (window.confirm("Delete all responses? This can't be undone.")) { deleteAllResponses(form.id); setCount(0); }
              }}
              className={`${btn} text-red-600`}
            >
              <Trash2 className="size-4" /> Delete all responses
            </button>
          </div>
        </Section>

        <Section title="Delete form" description="Removes the form and all of its responses for good.">
          <div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${form.name}" and all its responses? This can't be undone.`)) { deleteForm(form.id); router.push("/forms"); }
              }}
              className={`${btn} text-red-600`}
            >
              <Trash2 className="size-4" /> Delete this form
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}