"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BRAND, type LogoAsset } from "@/lib/brand";

/**
 * The logo's HEIGHT in each size. The width follows the picture's own shape, so it never stretches.
 * Change a value here to resize that size everywhere in the app.
 *   h-6 = 24px   h-8 = 32px   h-10 = 40px   h-12 = 48px   h-14 = 56px   h-20 = 80px
 */
const HEIGHT = {
  xs: "h-4",
  sm: "h-6",
  md: "h-10",
  lg: "h-12",
  xl: "h-16",
  "2xl": "h-20",
  "3xl": "h-24",
  "4xl": "h-32",
} as const;

export type LogoSize = keyof typeof HEIGHT;

export default function Logo({
  className = "",
  tone = "dark",
  compact = false,
  href = "/",
  size = "md",
  heightClass,
  priority = false,
}: {
  className?: string;
  tone?: "dark" | "light";
  compact?: boolean;
  href?: string | null;
  size?: LogoSize;
  heightClass?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const onDark = tone === "light";

  const asset: LogoAsset = compact
    ? onDark
      ? BRAND.logos.iconOnDark
      : BRAND.logos.iconOnLight
    : onDark
      ? BRAND.logos.onDark
      : BRAND.logos.onLight;

  // If a file is missing, show the plain name instead of a broken picture.
  const content = failed ? (
    <span className={`font-dela text-[15px] ${onDark ? "text-white" : "text-[#0b1437]"}`}>
      {compact ? BRAND.name.charAt(0) : BRAND.name}
    </span>
  ) : (
    <Image
      src={asset.src}
      alt={href === null ? BRAND.name : ""}
      width={asset.width}
      height={asset.height}
      priority={priority}
      onError={() => setFailed(true)}
      className={`${heightClass ?? HEIGHT[size]} w-auto object-contain object-left`}
    />
  );

  if (href === null) return <span className={`inline-flex min-w-0 items-center ${className}`}>{content}</span>;

  return (
    <Link href={href} aria-label={`${BRAND.name} home`} className={`inline-flex min-w-0 items-center ${className}`}>
      {content}
    </Link>
  );
}