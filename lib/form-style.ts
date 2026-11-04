import { getDesign } from "./form-designs";
import { THEMES, type FormDoc } from "./form-types";

/** Light or dark? Used to pick readable text on any colour the person chooses. */
export function isDarkHex(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.4;
}

export const readableOn = (bg: string) => (isDarkHex(bg) ? "#ffffff" : "#1b1b1f");

/**
 * The colours a form actually uses: the template design (or the standard look) first,
 * then anything the person picked themselves on top. An empty pick means "use the template's colour".
 */
export function lookOf(form: Pick<FormDoc, "designId" | "theme" | "style">) {
  const st = form.style;
  const design = getDesign(form.designId);
  const theme = THEMES[form.theme];

  const dark = st.cardBg ? isDarkHex(st.cardBg) : !!design?.dark;
  const custom = !!st.cardBg;

  const cardBg = st.cardBg || design?.cardBg || "#ffffff";
  const ink = st.textColor || (custom ? (dark ? "#ffffff" : "#1b1b1f") : (design?.cardText ?? "#0b1437"));
  const muted = dark ? "rgba(255,255,255,0.65)" : custom ? "#5b6478" : (design?.muted ?? "#5b6478");
  const fieldBg = st.fieldBg || (custom ? (dark ? "rgba(255,255,255,0.06)" : "#ffffff") : (design?.fieldBg ?? "#ffffff"));
  const line = st.fieldBorder || (custom ? (dark ? "rgba(255,255,255,0.18)" : "#dfe3ea") : (design?.fieldBorder ?? "#e3e8f0"));
  const accent = st.accent || design?.accent || theme.accent;
  const onAccent = st.accent ? readableOn(st.accent) : (design?.onAccent ?? theme.onAccent);
  const headerBg = st.headerBg || design?.headerBg || "";
  const headerText = st.headerText || (st.headerBg ? readableOn(st.headerBg) : (design?.headerText ?? "#ffffff"));
  const pageBg = st.pageBg || design?.pageBg || "";

  return {
    design,
    dark,
    cardBg,
    ink,
    muted,
    fieldBg,
    line,
    accent,
    onAccent,
    headerBg,
    headerText,
    pageBg,
    label: st.labelColor,
    /** true when the top of the form is a coloured band */
    banded: !!headerBg,
  };
}

/** Styles for the input boxes, labels and fonts. Scoped to the form so nothing leaks to the rest of the page. */
export const FORM_CSS = `
.ef-form .ef-field{font-family:var(--ef-input-font,inherit)}
.ef-form .ef-label{font-family:var(--ef-label-font,inherit);color:var(--ef-label,var(--ef-ink,#0b1437))}
.ef-form .ef-field:focus{outline:2px solid var(--accent);outline-offset:1px}
.ef-form[data-input="filled"] .ef-field{border-color:transparent;background-color:var(--ef-fill)}
.ef-form[data-input="underline"] .ef-field{border-width:0 0 2px;border-radius:0;background-color:transparent}
.ef-form[data-input="inset"] .ef-field{box-shadow:inset 0 2px 6px rgba(0,0,0,.22);background-color:var(--ef-fill)}
.ef-form[data-input="raised"] .ef-field{box-shadow:0 3px 0 rgba(0,0,0,.18),0 8px 14px rgba(0,0,0,.08)}
`;