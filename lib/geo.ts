import { Country, State } from "country-state-city";
import NaijaStates from "naija-state-local-government";
import { partKey, type Answers, type FormField } from "./form-types";

type Naija = {
  states?: () => unknown;
  lgas?: (state: string) => unknown;
  lga?: (state: string) => unknown;
  all?: () => unknown;
};
const naija = ((NaijaStates as unknown as { default?: Naija })?.default ?? NaijaStates) as Naija;

const rec = (x: unknown) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

/** The packages return lists in slightly different shapes, so turn any of them into plain names. */
function toNames(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v
      .map((x) => (typeof x === "string" ? x : String(rec(x).name ?? rec(x).lga ?? rec(x).state ?? "")))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const o = rec(v);
  return o.lgas || o.lga || o.states ? toNames(o.lgas ?? o.lga ?? o.states) : [];
}

const unique = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b));

function nigeriaStates(): string[] {
  try {
    const s = toNames(naija.states?.());
    if (s.length) return s;
  } catch {
    /* try the next way */
  }
  try {
    const all = naija.all?.();
    if (Array.isArray(all)) return all.map((x) => String(rec(x).state ?? rec(x).name ?? "")).filter(Boolean);
  } catch {
    /* nothing more to try */
  }
  return [];
}

function nigeriaLgas(state: string): string[] {
  try {
    const l = toNames(naija.lgas?.(state) ?? naija.lga?.(state));
    if (l.length) return l;
  } catch {
    /* try the next way */
  }
  try {
    const all = naija.all?.();
    if (Array.isArray(all)) {
      const hit = all.find((x) => String(rec(x).state ?? rec(x).name ?? "").toLowerCase() === state.toLowerCase());
      if (hit) return toNames(rec(hit).lgas ?? rec(hit).lga);
    }
  } catch {
    /* nothing more to try */
  }
  return [];
}

/* ---------- lists ---------- */

let countries: string[] | null = null;
export function getCountries(): string[] {
  if (!countries) countries = unique(Country.getAllCountries().map((c) => c.name));
  return countries;
}

const stateCache = new Map<string, string[]>();
export function getStates(country: string): string[] {
  const key = country.trim().toLowerCase();
  if (!key) return [];
  const hit = stateCache.get(key);
  if (hit) return hit;

  let list: string[] = key === "nigeria" ? nigeriaStates() : [];
  if (!list.length) {
    const c = Country.getAllCountries().find((x) => x.name.toLowerCase() === key);
    if (c) list = State.getStatesOfCountry(c.isoCode).map((s) => s.name);
  }
  const result = unique(list);
  stateCache.set(key, result);
  return result;
}

/** LGAs exist for Nigeria only. */
export function getLgas(country: string, state: string): string[] {
  if (country.trim().toLowerCase() !== "nigeria" || !state.trim()) return [];
  return unique(nigeriaLgas(state.trim()));
}

/** Server-side check that submitted countries, states and LGAs are real. */
export function geoAnswersValid(fields: FormField[], answers: Answers): boolean {
  for (const f of fields) {
    if (f.type !== "address") continue;
    const get = (p: string) => {
      const v = answers[partKey(f.id, p)];
      return typeof v === "string" ? v.trim() : "";
    };

    const hasCountry = f.parts.includes("country");
    const country = hasCountry ? get("country") : "Nigeria";
    if (hasCountry && country && !getCountries().includes(country)) return false;

    const state = f.parts.includes("state") ? get("state") : "";
    if (state) {
      const states = getStates(country);
      if (states.length && !states.includes(state)) return false;
    }

    const lga = f.parts.includes("lga") ? get("lga") : "";
    if (lga && country.toLowerCase() === "nigeria") {
      const lgas = getLgas(country, state);
      if (lgas.length && !lgas.includes(lga)) return false;
    }
  }
  return true;
}