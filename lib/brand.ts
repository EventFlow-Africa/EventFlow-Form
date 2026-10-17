export const DEFAULT_BRAND_COLOR = "#0b0d1e";

export const BRAND_COLORS = [
  { name: "Ink", hex: "#0b0d1e" },
  { name: "Indigo", hex: "#4338ca" },
  { name: "Emerald", hex: "#059669" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Amber", hex: "#d97706" },
  { name: "Sky", hex: "#0284c7" },
];

export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

/** Dark or white text, whichever is easier to read on this colour. */
export function readableOn(hex: string) {
  if (!isHexColor(hex)) return "#ffffff";
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? "#0b0d1e" : "#ffffff";
}

/** Only plain web links are allowed as a logo. Returns null if the link is not usable. */
export function safeLogoUrl(v: string) {
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}