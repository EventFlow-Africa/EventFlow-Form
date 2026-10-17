import Link from "next/link";

/** tone="light" is for dark backgrounds (e.g. the auth screens). */
export default function Logo({
  className = "",
  tone = "dark",
}: {
  className?: string;
  tone?: "dark" | "light";
}) {
  const light = tone === "light";
  return (
    <Link
      href="/"
      className={`flex items-center gap-2.5 ${className}`}
      aria-label="EventFlow Forms home"
    >
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-[#2a55d4] to-[#14246b]">
        <span className="flex flex-col gap-[3px]">
          <span className="block h-[2px] w-3.5 rounded bg-white" />
          <span className="block h-[2px] w-2.5 rounded bg-white" />
          <span className="block h-[2px] w-3.5 rounded bg-white" />
        </span>
      </span>
      <span className="leading-none">
        <span className={`font-dela block text-[15px] ${light ? "text-white" : "text-[#0b1437]"}`}>
          EventFlow
        </span>
        <span className={`mt-0.5 block text-[10px] ${light ? "text-white/60" : "text-[#5b6478]"}`}>
          Forms
        </span>
      </span>
    </Link>
  );
}