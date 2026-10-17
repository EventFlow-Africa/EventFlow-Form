import Link from "next/link";
import { Check } from "lucide-react";

const POINTS = [
  "Describe a form and get it built for you",
  "Share one link and collect responses",
  "Review and export every submission",
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_0.85fr]">
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="EventFlow Forms home">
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

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <h1 className="font-dela text-3xl">{title}</h1>
          <p className="mt-3 leading-relaxed text-ink/70">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-sm text-ink/70">{footer}</p>
        </div>
      </main>

      <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-end">
        <div className="absolute -right-24 -top-24 size-80 rounded-full bg-lime" aria-hidden />
        <h2 className="font-dela relative max-w-md text-3xl leading-tight">
          Forms that fill your room.
        </h2>
        <ul className="relative mt-8 space-y-4">
          {POINTS.map((p) => (
            <li key={p} className="flex items-start gap-3 text-white/80">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-lime text-ink">
                <Check className="size-3" strokeWidth={3} />
              </span>
              {p}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}