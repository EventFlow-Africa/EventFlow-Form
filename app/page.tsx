"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Download,
  Eye,
  Link2,
  Plus,
  Rocket,
  Sparkles,
  Inbox,
} from "lucide-react";

/* ---------- content ---------- */

const GENERATED_FIELDS = [
  { label: "Full name", type: "Short text" },
  { label: "Email address", type: "Email" },
  { label: "Phone number", type: "Phone" },
  { label: "Company", type: "Short text" },
  { label: "How will you attend?", type: "Single choice" },
];

const STEPS = [
  {
    icon: Sparkles,
    title: "Describe what you need",
    body: "Write it the way you'd tell a colleague. We turn it into questions and a thank-you page.",
  },
  {
    icon: Eye,
    title: "Check it in preview",
    body: "Try the form on desktop and mobile. Test submissions are validated but never saved.",
  },
  {
    icon: Rocket,
    title: "Publish and share",
    body: "Hit Publish and copy your link. Responses start landing straight away.",
  },
];

const TEMPLATES = [
  { name: "Event registration", body: "Attendee details, ticket type and attendance mode.", fields: 6 },
  { name: "Lead capture", body: "Short, high-converting contact capture.", fields: 4 },
  { name: "Contact / enquiry", body: "General questions and customer enquiries.", fields: 4 },
  { name: "Application form", body: "Volunteers, team members or programme applicants.", fields: 7 },
  { name: "Survey / feedback", body: "Gather opinions after an event or purchase.", fields: 5 },
  { name: "Waitlist", body: "Early access sign-ups for launches.", fields: 3 },
];

const FEATURES = [
  {
    title: "Every response in one table",
    body: "Search, filter by date, open any submission in a side panel and export everything to CSV.",
  },
  {
    title: "Decide what happens next",
    body: "Show a thank-you message, send people to your event website, or route them by their answer.",
  },
  {
    title: "A link that works anywhere",
    body: "Share one public link on WhatsApp, Instagram or email. Pause it any time by switching to draft.",
  },
  {
    title: "Start from your own words",
    body: "No blank page. Describe the form, pick a template, or build it field by field.",
  },
];

const FAQS = [
  {
    q: "Do I need design or technical skills?",
    a: "No. Describe your form in plain language or start from a template, then change anything you like in the editor.",
  },
  {
    q: "Can I edit a form after publishing it?",
    a: "Yes. Switch it back to draft to stop collecting responses, make your changes, then publish again.",
  },
  {
    q: "Do people need an account to fill my form?",
    a: "No. Anyone with your public link can respond once the form is published.",
  },
  {
    q: "How do I get my responses out?",
    a: "Open the Responses tab to review them, or export all of them to CSV in one click.",
  },
  {
    q: "Is this part of EventFlow?",
    a: "Yes. Forms is the first product in the EventFlow suite. More tools for conveners will follow.",
  },
];

/* ---------- small pieces ---------- */

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="EventFlow Forms home">
      <span className="grid size-9 place-items-center rounded-xl bg-ink">
        <span className="flex flex-col gap-[3px]">
          <span className="block h-[2.5px] w-4 rounded bg-lime" />
          <span className="block h-[2.5px] w-2.5 rounded bg-lime" />
        </span>
      </span>
      <span className="leading-none">
        <span className="font-dela block text-[15px]">EventFlow</span>
        <span className="text-xs text-ink/60">Forms</span>
      </span>
    </Link>
  );
}

function PrimaryButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo"
    >
      {children}
    </Link>
  );
}

function SecondaryButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-6 py-3.5 text-sm font-semibold transition hover:border-ink"
    >
      {children}
    </Link>
  );
}

/* The one memorable moment: a prompt becomes a form, field by field. */
function BuilderMockup() {
  const reduce = useReducedMotion();

  return (
    <div className="relative">
      <div className="absolute -inset-3 -z-10 rotate-2 rounded-[2rem] bg-lime" aria-hidden />
      <div className="rounded-2xl border border-black/[0.08] bg-white p-5 shadow-xl sm:p-6">
        <div className="rounded-xl bg-indigo-soft p-4">
          <p className="flex items-center gap-2 text-xs font-semibold text-indigo">
            <Sparkles className="size-3.5" /> You wrote
          </p>
          <p className="mt-2 text-sm leading-relaxed">
            Registration form for my leadership conference. Collect name, email, phone, company
            and how they&apos;ll attend. Thank them after.
          </p>
        </div>

        <p className="mb-3 mt-6 text-xs font-semibold text-ink/60">Your form, ready to edit</p>
        <ul className="space-y-2">
          {GENERATED_FIELDS.map((f, i) => (
            <motion.li
              key={f.label}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.5 + i * 0.35, duration: 0.4 }}
              className="flex items-center justify-between rounded-xl border border-black/[0.08] px-4 py-3"
            >
              <span className="text-sm font-medium">{f.label}</span>
              <span className="rounded-full bg-mist px-2.5 py-1 text-xs text-ink/60">{f.type}</span>
            </motion.li>
          ))}
        </ul>

        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 2.4 }}
          className="mt-5 flex items-center justify-between"
        >
          <span className="text-xs text-ink/60">5 questions · thank-you message added</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white">
            <Rocket className="size-3.5" /> Publish
          </span>
        </motion.div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default function Page() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-black/[0.08] bg-mist/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium md:flex" aria-label="Main">
            <a href="#how" className="hover:text-indigo">How it works</a>
            <a href="#templates" className="hover:text-indigo">Templates</a>
            <a href="#features" className="hover:text-indigo">Features</a>
            <a href="#faq" className="hover:text-indigo">FAQ</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden text-sm font-medium hover:text-indigo sm:block">
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo"
            >
              Create a form
            </Link>
          </div>
        </div>
      </header>

      <main className="overflow-x-clip">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-24">
          <div>
            <h1 className="font-dela text-4xl leading-[1.08] sm:text-5xl lg:text-6xl">
              Tell us the form you need. We&apos;ll build it.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink/70">
              Registrations, applications and enquiries for your event, ready in about a minute.
              Describe it, tweak it, share the link.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <PrimaryButton href="/signup">
                <Sparkles className="size-4" /> Build with AI
              </PrimaryButton>
              <SecondaryButton href="#templates">
                Start from a template <ArrowRight className="size-4" />
              </SecondaryButton>
            </div>
            <p className="mt-5 text-sm text-ink/60">
              Built by the team behind EventFlow, for conveners across Africa.
            </p>
          </div>
          <BuilderMockup />
        </section>

        {/* How it works: a true sequence */}
        <section id="how" className="border-y border-black/[0.08] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-dela max-w-xl text-3xl sm:text-4xl">From idea to live form in three steps.</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <div className="flex items-center gap-3">
                    <span className="font-dela grid size-10 place-items-center rounded-full bg-lime text-sm">
                      {i + 1}
                    </span>
                    <s.icon className="size-5 text-indigo" aria-hidden />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink/70">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Templates */}
        <section id="templates" className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-dela max-w-xl text-3xl sm:text-4xl">Or start with one that already works.</h2>
            <Link href="/signup" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo hover:underline">
              See all templates <ArrowRight className="size-4" />
            </Link>
          </div>
          <ul className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <li key={t.name}>
                <Link
                  href="/signup"
                  className="group block border-t border-black/[0.08] py-6 transition hover:border-ink"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-lg font-semibold group-hover:text-indigo">{t.name}</h3>
                    <span className="text-xs text-ink/60">{t.fields} fields</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{t.body}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Features */}
        <section id="features" className="bg-ink text-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="font-dela text-3xl sm:text-4xl">Less to set up. More to look at.</h2>
              <p className="mt-5 max-w-sm leading-relaxed text-white/70">
                Everything you need to collect answers and act on them, without the clutter.
              </p>
              <div className="mt-8 flex gap-3 text-white/70">
                <span className="inline-flex items-center gap-2 text-sm"><Inbox className="size-4 text-lime" /> Responses</span>
                <span className="inline-flex items-center gap-2 text-sm"><Link2 className="size-4 text-lime" /> Share link</span>
                <span className="inline-flex items-center gap-2 text-sm"><Download className="size-4 text-lime" /> CSV export</span>
              </div>
            </div>
            <dl className="divide-y divide-white/10">
              {FEATURES.map((f) => (
                <div key={f.title} className="py-6 first:pt-0">
                  <dt className="text-lg font-semibold">{f.title}</dt>
                  <dd className="mt-2 max-w-xl leading-relaxed text-white/70">{f.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="font-dela text-3xl sm:text-4xl">Questions, answered.</h2>
          <div className="mt-10 divide-y divide-black/[0.08] border-y border-black/[0.08]">
            {FAQS.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex items-center justify-between gap-4 text-left font-semibold">
                  {f.q}
                  <Plus className="faq-icon size-5 shrink-0 text-indigo transition-transform" aria-hidden />
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-ink/70">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-5 pb-20">
          <div className="mx-auto max-w-6xl rounded-3xl bg-lime px-6 py-14 text-center sm:px-12">
            <h2 className="font-dela mx-auto max-w-2xl text-3xl sm:text-4xl">
              Your next registration form is one sentence away.
            </h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <PrimaryButton href="/signup">
                <Sparkles className="size-4" /> Build with AI
              </PrimaryButton>
              <SecondaryButton href="#templates">Browse templates</SecondaryButton>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/[0.08]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-ink/60">
          <Logo />
          <p>© 2026 EventFlow Africa. All rights reserved.</p>
          <div className="flex gap-5">
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <a href="https://www.eventflowafrica.com" className="hover:text-ink">EventFlow</a>
          </div>
        </div>
      </footer>
    </>
  );
}