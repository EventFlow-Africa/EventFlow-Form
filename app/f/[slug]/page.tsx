import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PublicForm from "@/components/forms/PublicForm";
import { isCustomHost } from "@/lib/domain-host";
import { domainServesSlug } from "@/lib/domains";
import { getDesign } from "@/lib/form-designs";
import { availabilityState } from "@/lib/form-types";
import { getPublicForm } from "@/lib/forms-store";
import { canEmbedFormSlug } from "@/lib/plan-guard";

export const metadata: Metadata = {
  title: "Form | EventFlow Forms",
  robots: { index: false },
};

const DEFAULT_BG = "#f6f8fc";

/** The full-page background and the centred column. A template design changes the colour. */
function Page({ background = DEFAULT_BG, children }: { background?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen px-4 py-10 sm:py-16" style={{ backgroundColor: background }}>
      <div className="mx-auto w-full max-w-[44rem]">{children}</div>
    </main>
  );
}

/** Shown inside an iframe on another website when the form's owner is on a plan without embedding. */
function NotEmbeddable({ slug }: { slug: string }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-xl shadow-black/5 ring-1 ring-black/5 sm:p-12">
      <h1 className="text-2xl font-semibold text-[#0b1437]">This form can&apos;t be shown here</h1>
      <p className="mt-4 text-base text-[#5b6478]">You can still fill it in on its own page.</p>
      <a
        href={`/f/${slug}`}
        target="_top"
        rel="noopener"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#14246b] px-5 text-sm font-medium text-white shadow-md transition hover:bg-[#0b1437]"
      >
        Open the form
      </a>
      <p className="mt-8 text-sm text-[#5b6478]">Powered by EventFlow Forms</p>
    </div>
  );
}

/** A plain card used when the form can't take responses right now. */
function ClosedCard({ title, text }: { title: string; text: string }) {
  return (
    <Page>
      <div className="rounded-2xl bg-white p-8 text-center shadow-xl shadow-black/5 ring-1 ring-black/5 sm:p-12">
        <h1 className="text-2xl font-semibold text-[#0b1437]">{title}</h1>
        <p className="mt-4 text-base text-[#5b6478]">{text}</p>
        <p className="mt-8 text-sm text-[#5b6478]">Powered by EventFlow Forms</p>
      </div>
    </Page>
  );
}

const lagos = (iso: string) =>
  `${new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "long", timeStyle: "short" })} (Nigeria time)`;

async function FormContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Embedding a form on another website is a Creator-and-up feature. Browsers tell us when a page is
  // loaded inside a frame (Sec-Fetch-Dest) and from where (Sec-Fetch-Site); page scripts can't fake these.
  // Our own pages (same-origin) are always allowed.
  const h = await headers();
  const dest = h.get("sec-fetch-dest");
  const site = h.get("sec-fetch-site");
  const framed = dest === "iframe" || dest === "frame" || dest === "embed" || dest === "object";
  if (framed && site !== "same-origin" && !(await canEmbedFormSlug(slug))) {
    return (
      <Page>
        <NotEmbeddable slug={slug} />
      </Page>
    );
  }

  // On a customer's own domain, only show forms that belong to the workspace that owns that domain,
  // and only while the domain is active and the plan still includes custom domains.
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (isCustomHost(host) && !(await domainServesSlug(host, slug))) notFound();

  const data = await getPublicForm(slug);
  if (!data) notFound();

  const { form, branding } = data;

  // A draft (or unpublished) form shows its closed message instead of questions.
  if (form.status !== "published") return <ClosedCard title={form.title || "This form"} text={form.closedMessage} />;

  // Outside the owner's open period, the form shows when it opens or that it has closed.
  const openState = availabilityState(form.availability);
  if (openState === "not_yet") {
    return <ClosedCard title={form.title || "This form"} text={`This form opens on ${lagos(form.availability.opensAt)}.`} />;
  }
  if (openState === "closed") return <ClosedCard title={form.title || "This form"} text={form.closedMessage} />;

  // Template designs only show on plans with custom branding, even if one is stored on the form.
  const design = branding ? getDesign(form.designId) : null;

  return (
    <Page background={design?.pageBg ?? DEFAULT_BG}>
      <PublicForm form={form} branding={branding} />
    </Page>
  );
}

export default function PublicFormPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f6f8fc]" />}>
      <FormContent params={params} />
    </Suspense>
  );
}