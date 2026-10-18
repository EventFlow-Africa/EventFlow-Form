import Link from "next/link";

/**
 * tone="light" is for dark backgrounds (auth screens, workspace sidebar).
 * compact shows only the icon (collapsed sidebar).
 */
export default function Logo({
  className = "",
  tone = "dark",
  compact = false,
  href = "/",
}: {
  className?: string;
  tone?: "dark" | "light";
  compact?: boolean;
  href?: string;
}) {
  const light = tone === "light";
  return (
    <Link href={href} className={`flex items-center gap-2.5 ${className}`} aria-label="EventFlow Forms home">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#2a55d4] to-[#14246b]">
        <span className="flex flex-col gap-[3px]">
          <span className="block h-[2px] w-3.5 rounded bg-white" />
          <span className="block h-[2px] w-2.5 rounded bg-white" />
          <span className="block h-[2px] w-3.5 rounded bg-white" />
        </span>
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`font-dela block text-[15px] ${light ? "text-white" : "text-[#0b1437]"}`}>
            EventFlow
          </span>
          <span className={`mt-0.5 block text-[10px] ${light ? "text-white/60" : "text-[#5b6478]"}`}>
            Forms
          </span>
        </span>
      )}
    </Link>
  );
}