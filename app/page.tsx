"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MotionConfig, motion, useReducedMotion, animate, useInView, type Variants } from "framer-motion";
import { ArrowRight, ArrowUp, Check, ChevronDown, Pencil, Send, ShieldCheck, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import TemplateGallery from "@/components/templates/TemplateGallery";

/*
  Colour tokens used below (inline hex so this file works without Tailwind config changes):
  navy #14246b · navy-deep #0b1437 · blue #2a55d4 · paper #f6f8fc · band #edf1f8 · line #e3e8f0 · muted #5b6478
*/

/* ---------- content ---------- */
const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

const STEPS = [
  {
    icon: Sparkles,
    title: "Say what you're collecting",
    body: "“Workshop registration with dietary needs.” That's it. You get a complete, editable form instantly.",
  },
  {
    icon: Pencil,
    title: "Make it look like you",
    body: "Add your logo, header image, colours and fonts so every form feels professionally designed.",
  },
  {
    icon: Send,
    title: "Share one link. Get results.",
    body: "Send it anywhere, see every response in one place and export your list whenever you need it.",
  },
];

const CHAT_FIELDS = [
  "Full name",
  "Email address",
  "Company or organisation",
  "How will you attend?",
  "Dietary requirements",
];

const BENEFITS = [
  {
    icon: Pencil,
    title: "Look established from day one",
    body: "Your logo, your colours, your fonts — and no platform watermark on paid plans.",
  },
  {
    icon: ShieldCheck,
    title: "Never lose a lead again",
    body: "Every response lands in your private workspace, searchable and ready to export.",
  },
  {
    icon: Send,
    title: "Guide people to the next step",
    body: "Send respondents to a thank-you page, payment link or your website the moment they submit.",
  },
];

/* TODO: replace these answers with your real product copy. */
const FAQS = [
  {
    q: "Can respondents fill out a form without an account?",
    a: "Yes. Anyone with your published public link can respond without signing in.",
  },
  {
    q: "What happens when I reach my plan limit?",
    a: "Your existing forms and responses stay available. You’ll need to upgrade before adding more forms or accepting submissions beyond your allowance.",
  },
  {
    q: "Can I make forms match my brand?",
    a: "Builder, Creator and Influencer include custom branding. Free forms use the standard EventFlow appearance.",
  },
  {
    q: "Are payments and messages live?",
    a: "Not yet. Checkout and follow-up integrations are clearly labelled simulations until a real payment or messaging provider is configured.",
  },
];

/* ---------- AI chat phone mockup ---------- */

function PhoneMockup() {
  const reduce = useReducedMotion();

  return (
    <div className="mx-auto w-[300px] overflow-hidden rounded-[2.25rem] border-[7px] border-[#5b6578] bg-white shadow-xl sm:w-[330px]">
      <div className="flex items-center gap-1.5 border-b border-[#e3e8f0] px-4 py-3 text-xs font-semibold text-[#14246b]">
        <Sparkles className="size-3.5" /> Create with AI
      </div>

      <div className="px-4 pb-4 pt-4">
        <div className="flex justify-end">
          <p className="max-w-[85%] rounded-xl rounded-br-sm bg-[#14246b] px-3.5 py-2.5 text-xs font-medium leading-snug text-white">
            Create a registration form for my leadership summit
          </p>
        </div>

        <p className="mt-3 text-[10px] text-[#5b6478]">Building your draft…</p>

        <div className="mt-2 rounded-xl border border-[#e3e8f0] p-3.5 shadow-sm">
          <p className="text-xs font-semibold text-[#0b1437]">Leadership Summit Registration</p>
          <ul className="mt-3 space-y-2">
            {CHAT_FIELDS.map((label, i) => (
              <motion.li
                key={label}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: reduce ? 0 : 0.2 + i * 0.2, duration: 0.35 }}
                className="flex items-center gap-2 text-[11px] text-[#5b6478]"
              >
                <Check className="size-3 text-[#2a55d4]" aria-hidden /> {label}
              </motion.li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex items-center gap-2 rounded-full border border-[#e3e8f0] py-1.5 pl-3.5 pr-1.5">
          <span className="flex-1 text-[11px] text-[#9aa3b5]">Ask for changes…</span>
          <span className="grid size-6 place-items-center rounded-full bg-[#14246b] text-white">
            <ArrowUp className="size-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

function CountUp({
  from = 1,
  to = 60,
  duration = 1.6, // lower = faster
  delay = 0.4,
}: {
  from?: number;
  to?: number;
  duration?: number;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(from, to, {
      duration,
      delay,
      ease: "easeOut", // fast at first, settles on 60
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, from, to, duration, delay]);

  return (
    <span
      ref={ref}
      className="inline-block tabular-nums"
      style={{ minWidth: "2ch" }} // stops the layout from jumping as digits change
    >
      {value}
    </span>
  );
}

/* ---------- page ---------- */

export default function Page() {
  return (
    <>
      <Navbar />

      <main className="overflow-x-clip">
        {/* Hero */}
        <MotionConfig reducedMotion="user">
      <section className="relative isolate overflow-hidden bg-[#0b1437] text-white">
        {/* Put your hero photo at /public/images/hero-event.jpg */}
        <motion.div
          initial={{ scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.6, ease: "easeOut" }}
          className="absolute inset-0 -z-20"
        >
          <Image
            src="/images/hero-event.png"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-right"
          />
        </motion.div>

        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0b1437]/95 via-[#14246b]/80 to-[#14246b]/40"
        />

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="mx-auto max-w-6xl px-5 pb-24 pt-20 lg:pb-32 lg:pt-28"
        >
          <motion.p
            variants={fadeUp}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur"
          >
            <Sparkles className="size-3.5" aria-hidden /> Build &amp; launch in under 60 seconds
          </motion.p>

          <motion.h1
            variants={fadeUp}
            className="font-dela mt-8 max-w-2xl text-4xl font-normal leading-[1.1] sm:text-5xl lg:text-6xl"
          >
            Turn any idea into a published{" "}
            <span className="shine-text">
              form in <CountUp /> seconds.
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-6 max-w-lg text-base leading-relaxed text-white/80"
          >
            Describe what you need in plain English. AI instantly structures your questions, logic, and design, so
            you can start capturing registrations, client enquiries, and leads right away.
          </motion.p>

          <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#14246b] transition hover:bg-white/90"
              >
                Build my form free <ArrowRight className="size-4" />
              </Link>
            </motion.div>
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/templates"
                className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Browse 30+ templates
              </Link>
            </motion.div>
          </motion.div>

          <motion.p variants={fadeUp} className="mt-5 text-xs text-white/70">
            Free to start · No card needed · Looks great on every phone
          </motion.p>
        </motion.div>
      </section>
    </MotionConfig>

        {/* Three steps */}
        <section className="bg-[#f6f8fc]">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <div className="grid gap-6 md:grid-cols-2 md:items-start">
              <h2 className="font-dela max-w-sm text-2xl font-normal leading-tight text-[#0b1437] sm:text-3xl">
                You focus on your people. We handle the form.
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-[#5b6478] md:ml-auto">
                Whether you&apos;re hosting a summit, taking bookings or opening applications — get from “I need a
                form” to “responses are coming in” in three steps.
              </p>
            </div>

            <ol className="mt-14 grid gap-10 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="border-t border-[#d9dfeb] pt-6">
                  <div className="flex items-center justify-between">
                    <s.icon className="size-5 text-[#2a55d4]" aria-hidden />
                    <span className="text-xs text-[#9aa3b5]">0{i + 1}</span>
                  </div>
                  <h3 className="mt-6 text-base font-semibold text-[#0b1437]">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5b6478]">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Just talk */}
        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#2a55d4]">Skip the blank page</p>
              <h2 className="font-dela mt-4 max-w-md text-2xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
                Just talk. Your form builds itself.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[#5b6478]">
                Ask for “make phone optional”, “add a ticket type question” or “use Playfair font” and watch it
                change. What used to take an afternoon now takes one sentence.
              </p>
              <Link
                href="/signup"
                className="mt-7 inline-flex items-center gap-2 rounded-md bg-[#14246b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b1437]"
              >
                Try it now <Sparkles className="size-3.5" aria-hidden />
              </Link>
            </div>
            <PhoneMockup />
          </div>
        </section>

        {/* Templates (shared gallery component) */}
        <section id="templates" className="bg-[#f6f8fc]">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-xs font-semibold text-[#2a55d4]">Ready when you are</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-dela max-w-xl text-2xl font-normal text-[#0b1437] sm:text-4xl">
                Pick a proven design. Go live in minutes.
              </h2>
              <Link
                href="/templates"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#0b1437] transition hover:text-[#2a55d4]"
              >
                All templates <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="mt-8">
              <TemplateGallery limit={6} />
            </div>
          </div>
        </section>

        {/* Benefits band */}
        <section className="bg-[#edf1f8]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-3">
            {BENEFITS.map((b) => (
              <div key={b.title}>
                <b.icon className="size-5 text-[#2a55d4]" aria-hidden />
                <h3 className="mt-5 text-base font-semibold text-[#0b1437]">{b.title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#5b6478]">{b.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="bg-white">
          <div className="mx-auto max-w-2xl px-5 py-20">
            <h2 className="font-dela text-center text-2xl font-normal text-[#0b1437] sm:text-4xl">
              Good questions. Clear answers.
            </h2>
            <div className="mt-10 divide-y divide-[#e3e8f0] border-y border-[#e3e8f0]">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-[#0b1437] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronDown
                      className="size-4 shrink-0 text-[#5b6478] transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5b6478]">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-[#0b1437] text-center text-white">
          <div className="mx-auto max-w-3xl px-5 py-20">
            <h2 className="font-dela text-2xl font-normal sm:text-4xl">Got an event, launch or offer coming up?</h2>
            <p className="mt-4 text-sm text-white/80">
              Have your form live and collecting responses in the next few minutes.
            </p>
            <Link
              href="/signup"
              className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#14246b] transition hover:bg-white/90"
            >
              Build my form free <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e3e8f0] bg-[#f6f8fc]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-[#5b6478]">
          <p>EventFlow Forms · Built for meaningful connections.</p>
          <div className="flex gap-5">
            <Link href="/pricing" className="transition hover:text-[#0b1437]">Pricing</Link>
            <Link href="/templates" className="transition hover:text-[#0b1437]">Templates</Link>
          </div>
        </div>
      </footer>
    </>
  );
}