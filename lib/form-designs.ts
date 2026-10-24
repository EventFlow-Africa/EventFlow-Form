import type { Template } from "./templates";

export type FormDesign = {
  id: string;
  label: string;
  pageBg: string;
  cardBg: string;
  cardText: string;
  muted: string;
  fieldBg: string;
  fieldBorder: string;
  headerBg: string;
  headerText: string;
  /** true when the header is dark, so the white logo is used */
  headerDark: boolean;
  accent: string;
  onAccent: string;
  /** dark card: inputs and text switch to light colours */
  dark: boolean;
};

const light = (
  id: string,
  label: string,
  pageBg: string,
  headerBg: string,
  headerText: string,
  accent: string,
  onAccent = "#ffffff",
): FormDesign => ({
  id,
  label,
  pageBg,
  cardBg: "#ffffff",
  cardText: "#1b1b1f",
  muted: "#5b6478",
  fieldBg: "#ffffff",
  fieldBorder: "#dfe3ea",
  headerBg,
  headerText,
  headerDark: headerText === "#ffffff",
  accent,
  onAccent,
  dark: false,
});

const dark = (id: string, label: string, pageBg: string, cardBg: string): FormDesign => ({
  id,
  label,
  pageBg,
  cardBg,
  cardText: "#ffffff",
  muted: "rgba(255,255,255,0.65)",
  fieldBg: "rgba(255,255,255,0.06)",
  fieldBorder: "rgba(255,255,255,0.18)",
  headerBg: cardBg,
  headerText: "#ffffff",
  headerDark: true,
  accent: "#f1d58a",
  onAccent: "#1b1b1f",
  dark: true,
});

export const DESIGNS: Record<string, FormDesign> = {
  red: light("red", "Sunset coral", "#fcd9cc", "linear-gradient(135deg,#b3261e,#d4561f)", "#ffffff", "#c8202b"),
  crimson: light("crimson", "Crimson", "#f7d0d0", "#b3202b", "#ffffff", "#c8202b"),
  blue: light("blue", "Ocean blue", "#cfdffb", "#1f55d6", "#ffffff", "#1f55d6"),
  sky: light("sky", "Sky", "#c9e0fa", "linear-gradient(135deg,#1f55d6,#2f86e8)", "#ffffff", "#1f55d6"),
  launch: light("launch", "Launch gradient", "#bcd3f7", "linear-gradient(135deg,#1f55d6,#14246b)", "#ffffff", "#1f55d6"),
  white: light("white", "Clean white", "#e6e8ec", "#ffffff", "#14246b", "#14246b"),
  navy: light("navy", "Midnight navy", "#d6e0f5", "#14246b", "#ffffff", "#14246b"),
  green: light("green", "Forest", "#cde6d6", "#0f4a38", "#ffffff", "#0f4a38"),
  magenta: light("magenta", "Berry", "#f8d4e1", "#b0305a", "#ffffff", "#b0305a"),
  gold: light("gold", "Charcoal and gold", "#15171b", "#f1d58a", "#1b1b1f", "#1b1b1f"),
  inkCream: light("inkCream", "Ink and cream", "#ece4cf", "#1b1b1f", "#ffffff", "#1b1b1f"),
  cream: {
    ...light("cream", "Paper", "#e9e2d0", "#faf7ef", "#1b1b1f", "#1c1c1c"),
    cardBg: "#faf7ef",
    fieldBorder: "#e2dccb",
  },
  night: dark("night", "Night green", "#111418", "#16231f"),
  nightNavy: dark("nightNavy", "Night navy", "#0e1115", "#141b2d"),
};

export const DESIGN_LIST = Object.values(DESIGNS);

export const isDesignId = (id: string) => Object.prototype.hasOwnProperty.call(DESIGNS, id);

/** The design for a form, or null for the standard look. */
export const getDesign = (id: string | undefined): FormDesign | null => (id && isDesignId(id) ? DESIGNS[id] : null);

/** Which design matches a template: the one whose page colour equals the template's preview backdrop. */
export function designIdForTemplate(t: Pick<Template, "theme">): string {
  const hex = /#[0-9a-f]{6}/i.exec(t.theme.backdrop)?.[0].toLowerCase();
  return DESIGN_LIST.find((d) => d.pageBg.toLowerCase() === hex)?.id ?? "";
}