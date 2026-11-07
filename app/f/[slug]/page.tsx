import { Suspense } from "react";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PublicForm from "@/components/forms/PublicForm";
import { isCustomHost } from "@/lib/domain-host";
import { domainServesSlug } from "@/lib/domains";
import { adminDb } from "@/lib/firebase-admin";
import { isMediaUrl } from "@/lib/form-types";
import { getPublicForm } from "@/lib/forms-store";
import { canEmbedFormSlug } from "@/lib/plan-guard";

const DEFAULT_META: Metadata = { title: "Form | EventFlow Forms", robots: { index: false } };

/**
 * What the form's owner chose to show when the link is shared (title, description, picture).
 * Kept for a minute so a busy link doesn't read the database every time. Draft forms share nothing.
 */
async function loadShareMeta(slug: string) {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  const snap = await adminDb.collection("forms").where("slug", "==", slug).limit(1).get();
  const d = snap.docs[0];
  if (!d || d.get("status") !== "published") return null;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const pick = (...urls: unknown[]) => urls.find((u): u is string => typeof u === "string" && isMediaUrl(u)) ?? "";
  return {
    title: text(d.get("shareTitle"), 70) || text(d.get("title"), 70) || "Form",
    description: text(d.get("shareDescription"), 160) || text(d.get("description"), 160),
    // The owner's own share picture first, then the header image, then the logo.
    image: pick(d.get("shareImageUrl"), d.get("headerImageUrl"), d.get("logoUrl")),
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  try {
    const { slug } = await params;
    const meta = await loadShareMeta(slug);
    if (!meta) return DEFAULT_META;
    // Chat apps need the full address of the picture, so add our site's address in front.
    const origin = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
    const image = meta.image ? `${origin}${meta.image}` : "";
    return {
      title: { absolute: meta.title },
      description: meta.description || undefined,
      robots: { index: false },
      openGraph: {
        type: "website",
        title: meta.title,
        description: meta.description || undefined,
        ...(image ? { images: [{ url: image }] } : {}),
      },
      twitter: {
        card: image ? "summary_large_image" : "summary",
        title: meta.title,
        description: meta.description || undefined,
        ...(image ? { images: [image] } : {}),
      },
    };
  } catch {
    return DEFAULT_META;
  }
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
    return <NotEmbeddable slug={slug} />;
  }

  // On a customer's own domain, only show forms that belong to the workspace that owns that domain,
  // and only while the domain is active and the plan still includes custom domains.
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (isCustomHost(host) && !(await domainServesSlug(host, slug))) notFound();

  const data = await getPublicForm(slug);
  if (!data) notFound();

  const { form, branding } = data;

  // A draft (or unpublished) form shows its closed message instead of questions.
  if (form.status !== "published") {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xl shadow-black/5 ring-1 ring-black/5 sm:p-12">
        <h1 className="text-2xl font-semibold text-[#0b1437]">{form.title || "This form"}</h1>
        <p className="mt-4 text-base text-[#5b6478]">{form.closedMessage}</p>
        <p className="mt-8 text-sm text-[#5b6478]">Powered by EventFlow Forms</p>
      </div>
    );
  }

  return <PublicForm form={form} branding={branding} />;
}

export default function PublicFormPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <main className="min-h-screen bg-[#f6f8fc] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-[44rem]">
        <Suspense fallback={null}>
          <FormContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}