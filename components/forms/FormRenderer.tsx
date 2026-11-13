"use client";

/*
  Renders a form for people to fill in. Used by the Preview tab and by the public form page.
*/

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Clock, Upload } from "lucide-react";
import Logo from "@/components/Logo";
import { FORM_CSS, lookOf } from "@/lib/form-style";
import {
  ADDRESS_PARTS,
  FILE_ACCEPT,
  FILE_HELP,
  FILE_TYPES,
  FONTS,
  LOGO_SIZES,
  MAX_FILE_BYTES,
  TEXT_FONTS,
  googleFontsHref,
  HINTS,
  NAME_PARTS,
  OTHER_VALUE,
  THEMES,
  acceptsOther,
  estimateMinutes,
  fileExt,
  filterInput,
  filterNamePart,
  filterPostal,
  hasBlocked,
  isMediaUrl,
  optionsFor,
  otherKey,
  otherLabelOf,
  pagesOf,
  partKey,
  redirectTarget,
  validateAnswers,
  type Answers,
  type FormDoc,
  type FormField,
} from "@/lib/form-types";
import { ICONS } from "./field-icons";

type Props = {
  form: FormDoc;
  /** Test mode: validates, shows the result, never saves or redirects */
  preview?: boolean;
  /** false on plans without custom branding: the form keeps EventFlow's look */
  branding?: boolean;
  /** Live mode: save the response. Return a redirectUrl to override where people go next. */
  onSubmit?: (answers: Answers, extra?: { website?: string }) => Promise<{ redirectUrl?: string } | void>;
  /** The security check (Turnstile), shown beside the Submit button, or under it when there isn't room. */
  securityCheck?: React.ReactNode;
};

/* Colours come from CSS variables, so a template design can restyle everything. The values after the comma are the standard look. */
const INK = "text-[color:var(--ef-ink,#0b1437)]";
const MUTED = "text-[color:var(--ef-muted,#5b6478)]";
const ERR = "text-[color:var(--ef-error,#dc2626)]";
const HINT = "text-[color:var(--ef-hint,#b45309)]";
type CustomCSSProperties = React.CSSProperties & {
  [key: `--${string}`]: string | number | undefined;
};
const inputCls =
  "h-12 w-full rounded-xl border border-[color:var(--ef-line,#e3e8f0)] bg-[color:var(--ef-field,#ffffff)] px-4 text-base text-[color:var(--ef-ink,#0b1437)] outline-none transition placeholder:text-[color:var(--ef-placeholder,#9aa3b5)] focus:border-[color:var(--accent)] focus:ring-2 focus:ring-black/10 disabled:cursor-not-allowed disabled:opacity-60 ef-field";

const NAME_AUTOCOMPLETE = { first: "given-name", middle: "additional-name", last: "family-name" } as const;

/* ---------- countries, states and LGAs, loaded when needed ---------- */

const geoCache = new Map<string, Promise<string[]>>();

function fetchGeo(qs: string): Promise<string[]> {
  let p = geoCache.get(qs);
  if (!p) {
    p = fetch(`/api/geo?${qs}`).then(async (r) => {
      if (!r.ok) throw new Error("geo");
      const d = (await r.json()) as { items?: unknown };
      return Array.isArray(d.items) ? d.items.filter((x): x is string => typeof x === "string") : [];
    });
    p.catch(() => geoCache.delete(qs));
    geoCache.set(qs, p);
  }
  return p;
}

function useGeoList(params: Record<string, string> | null) {
  const key = params ? new URLSearchParams(params).toString() : "";
  const [result, setResult] = useState<{ key: string; items: string[] }>({ key: "", items: [] });

  useEffect(() => {
    if (!key) return;
    let live = true;
    fetchGeo(key)
      .then((items) => live && setResult({ key, items }))
      .catch(() => live && setResult({ key, items: [] })); // if it can't load, the box becomes a normal text box
    return () => {
      live = false;
    };
  }, [key]);

  const ready = !!key && result.key === key;
  return { items: ready ? result.items : [], loading: !!key && !ready };
}

/* ---------- Name and Address ---------- */

type CompositeProps = {
  f: FormField;
  answers: Answers;
  errors: Record<string, string>;
  hints: Record<string, string>;
  setPart: (f: FormField, part: string, raw: string) => void;
};

function Caption({ id, label, required }: { id: string; label: string; required: boolean }) {
  return (
    <label htmlFor={id} className={`mt-1.5 block text-xs ${MUTED}`}>
      {label}
      {required && <span className={`ml-0.5 ${ERR}`}>*</span>}
    </label>
  );
}

function PartMessage({ error, hint, id }: { error?: string; hint?: string; id: string }) {
  if (error)
    return (
      <p id={`${id}-error`} role="alert" className={`mt-1 text-xs ${ERR}`}>
        {error}
      </p>
    );
  if (hint)
    return (
      <p role="status" className={`mt-1 text-xs ${HINT}`}>
        {hint}
      </p>
    );
  return null;
}

function NameField({ f, answers, errors, hints, setPart }: CompositeProps) {
  const parts = NAME_PARTS.filter((p) => f.parts.includes(p.id));
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-4">
      {parts.map((p) => {
        const key = partKey(f.id, p.id);
        const id = `q-${key}`;
        const value = typeof answers[key] === "string" ? (answers[key] as string) : "";
        return (
          <div key={p.id}>
            <input
              id={id}
              value={value}
              autoComplete={NAME_AUTOCOMPLETE[p.id]}
              maxLength={60}
              onChange={(e) => setPart(f, p.id, e.target.value)}
              aria-invalid={!!errors[key]}
              aria-describedby={errors[key] ? `${id}-error` : undefined}
              className={inputCls}
            />
            <Caption id={id} label={p.label} required={f.required && p.id !== "middle"} />
            <PartMessage id={id} error={errors[key]} hint={hints[key]} />
          </div>
        );
      })}
    </div>
  );
}

function AddressField({ f, answers, errors, hints, setPart }: CompositeProps) {
  const has = (p: string) => f.parts.includes(p);
  const get = (p: string) => (typeof answers[partKey(f.id, p)] === "string" ? (answers[partKey(f.id, p)] as string) : "");

  // Without a Country part, the form is for Nigeria.
  const country = has("country") ? get("country") : "Nigeria";
  const isNigeria = country.toLowerCase() === "nigeria";
  const state = get("state");

  const countries = useGeoList(has("country") ? { type: "countries" } : null);
  const states = useGeoList(has("state") && country ? { type: "states", country } : null);
  const lgas = useGeoList(has("lga") && isNigeria && state ? { type: "lgas", country, state } : null);

  const required = (p: string) => f.required && p !== "middle";

  const select = (p: string, items: string[], opts: { loading?: boolean; locked?: string; auto?: string }) => {
    const key = partKey(f.id, p);
    const id = `q-${key}`;
    return (
      <select
        id={id}
        value={get(p)}
        disabled={!!opts.locked || !!opts.loading}
        autoComplete={opts.auto}
        onChange={(e) => setPart(f, p, e.target.value)}
        aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `${id}-error` : undefined}
        className={inputCls}
      >
        <option value="">{opts.locked ?? (opts.loading ? "Loading…" : "Select")}</option>
        {items.map((i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </select>
    );
  };

  const text = (p: string, max: number, auto?: string) => {
    const key = partKey(f.id, p);
    const id = `q-${key}`;
    return (
      <input
        id={id}
        value={get(p)}
        maxLength={max}
        autoComplete={auto}
        inputMode={p === "postal" && isNigeria ? "numeric" : undefined}
        onChange={(e) => setPart(f, p, e.target.value)}
        aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `${id}-error` : undefined}
        className={inputCls}
      />
    );
  };

  const cells: { part: string; wide?: boolean; control: React.ReactNode }[] = [];
  const label = (p: string) => ADDRESS_PARTS.find((x) => x.id === p)!.label;

  if (has("street")) cells.push({ part: "street", wide: true, control: text("street", 150, "street-address") });
  if (has("country")) cells.push({ part: "country", control: select("country", countries.items, { loading: countries.loading, auto: "country-name" }) });
  if (has("state")) {
    const control = !country
      ? select("state", [], { locked: "Select a country first" })
      : states.loading
        ? select("state", [], { loading: true })
        : states.items.length
          ? select("state", states.items, { auto: "address-level1" })
          : text("state", 100, "address-level1");
    cells.push({ part: "state", control });
  }
  if (has("lga") && isNigeria) {
    const control = !state
      ? select("lga", [], { locked: "Select a state first" })
      : lgas.loading
        ? select("lga", [], { loading: true })
        : lgas.items.length
          ? select("lga", lgas.items, {})
          : text("lga", 100);
    cells.push({ part: "lga", control });
  }
  if (has("city")) cells.push({ part: "city", control: text("city", 80, "address-level2") });
  if (has("postal")) cells.push({ part: "postal", control: text("postal", 10, "postal-code") });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cells.map((c) => {
        const key = partKey(f.id, c.part);
        const id = `q-${key}`;
        return (
          <div key={c.part} className={c.wide ? "sm:col-span-2" : ""}>
            {c.control}
            <Caption id={id} label={label(c.part)} required={required(c.part)} />
            <PartMessage id={id} error={errors[key]} hint={hints[key]} />
          </div>
        );
      })}
    </div>
  );
}

/* ---------- the form ---------- */

export default function FormRenderer({ form, preview = false, branding = true, onSubmit, securityCheck }: Props) {
  // Design is free on every plan. `branding` only decides whether the small "Powered by EventFlow" footer can be hidden.
  const look = lookOf(form);
  const { dark, accent, onAccent } = look;
  const font = FONTS[form.font];
  // Load the real font files so the form looks the same on every phone, not only where the font is installed.
  const fontsHref = googleFontsHref([
    ...(font.google ?? []),
    TEXT_FONTS[form.style.labelFont]?.google,
    TEXT_FONTS[form.style.inputFont]?.google,
  ]);
  const showBrand = !branding || form.showLogo;
  const logo = isMediaUrl(form.logoUrl) ? form.logoUrl : "";
  const header = isMediaUrl(form.headerImageUrl) ? form.headerImageUrl : "";
  const background = isMediaUrl(form.backgroundImageUrl) ? form.backgroundImageUrl : "";
  // A header image replaces the logo: when there is one, the top of the form is the image alone.
  // The person's own logo goes at the top. EventFlow's logo only appears at the bottom, as "Powered by".
  const showTopLogo = !header && !!logo;

  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  // The form allows one response per person, and this person has already responded.
  const [already, setAlready] = useState(false);
  const [next, setNext] = useState(""); // where to send people when the form is embedded in another site
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Pages: Classic shows everything on one page. Card and Multi-step split the questions into pages.
  const formTop = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const pages = pagesOf(form.fields, form.presentation ?? "classic");
  const lastStep = pages.length - 1;
  const current = Math.min(step, lastStep);
  const page = pages[current];
  const multi = pages.length > 1;

  // "Takes 2 minutes": worked out from the questions, never set by the form's owner.
  const minutes = estimateMinutes(form.fields);
  const takes = form.fields.some((f) => f.type !== "heading") ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium">
      <Clock className="size-4" aria-hidden /> Takes {minutes} minute{minutes === 1 ? "" : "s"}
    </span>
  ) : null;

  const go = (to: number) => {
    setStep(to);
    setError("");
    // On a phone the next page can start above the screen, so bring the top of the form back into view.
    window.setTimeout(() => {
      const top = formTop.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) formTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  };

  const goNext = () => {
    const found = validateAnswers(page, answers);
    setErrors((e) => ({ ...e, ...found }));
    if (Object.keys(found).length) {
      setError("Please check the highlighted questions.");
      return;
    }
    go(current + 1);
  };

  // Files people are uploading to "File upload" questions.
  const [files, setFiles] = useState<Record<string, { name: string; progress: number; busy: boolean }>>({});
  const uploading = Object.values(files).some((x) => x.busy);

  const clearError = (...keys: string[]) =>
    setErrors((e) => {
      if (!keys.some((k) => e[k])) return e;
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });

  /** A short, temporary message when a character isn't allowed in a box. */
  const flash = (key: string, text: string) => {
    setHints((h) => ({ ...h, [key]: text }));
    window.setTimeout(
      () =>
        setHints((h) => {
          const { [key]: _gone, ...rest } = h;
          return rest;
        }),
      2500,
    );
  };

  const set = (id: string, value: string | string[]) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    clearError(id);
  };

  /** The text box that opens when someone picks the "Other" choice. */
  const setOther = (f: FormField, value: string) => {
    setAnswers((a) => ({ ...a, [otherKey(f.id)]: value.slice(0, 300) }));
    clearError(f.id);
  };
  const otherBox = (f: FormField) => {
    const typed = answers[otherKey(f.id)];
    return (
      <input
        id={`q-${f.id}-other`}
        value={typeof typed === "string" ? typed : ""}
        maxLength={300}
        autoFocus
        placeholder="Type your answer"
        aria-label={`${f.label}: ${otherLabelOf(f)}`}
        onChange={(e) => setOther(f, e.target.value)}
        className={`${inputCls} mt-2`}
      />
    );
  };

  /** Plain boxes (phone, number, email and so on): only allowed characters get in. */
  const setSimple = (f: FormField, raw: string) => {
    if ((f.type === "tel" && hasBlocked("tel", raw)) || (f.type === "number" && hasBlocked("number", raw))) {
      flash(f.id, HINTS[f.type] ?? "");
    }
    set(f.id, filterInput(f.type, raw));
  };

  /** Parts of a Name or Address. Changing the country or state clears the lists that depend on it. */
  const setPart = (f: FormField, part: string, raw: string) => {
    const key = partKey(f.id, part);
    let next = raw.slice(0, 150);

    if (f.type === "name" || part === "city") {
      if (hasBlocked("name", raw)) flash(key, "Letters only.");
      next = filterNamePart(raw, part === "city" ? 80 : 60);
    } else if (part === "postal") {
      const country = f.parts.includes("country")
        ? typeof answers[partKey(f.id, "country")] === "string"
          ? (answers[partKey(f.id, "country")] as string)
          : ""
        : "Nigeria";
      const ng = country.toLowerCase() === "nigeria";
      if (hasBlocked(ng ? "postalNg" : "postal", raw)) {
        flash(key, ng ? "Numbers only." : "Letters, numbers, spaces and hyphens only.");
      }
      next = filterPostal(raw, country);
    }

    setAnswers((a) => {
      const out = { ...a, [key]: next };
      if (part === "country") {
        delete out[partKey(f.id, "state")];
        delete out[partKey(f.id, "lga")];
      }
      if (part === "state") delete out[partKey(f.id, "lga")];
      return out;
    });
    clearError(key, partKey(f.id, "state"), partKey(f.id, "lga"));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Pressing Enter on an earlier page moves to the next page instead of sending the form.
    if (current < lastStep) {
      goNext();
      return;
    }
    const found = validateAnswers(form.fields, answers);
    setErrors(found);
    if (Object.keys(found).length) {
      // Take the person to the first page that has a problem.
      const bad = pages.findIndex((p) =>
        p.some((f) => Object.keys(found).some((k) => k === f.id || k.startsWith(`${f.id}:`))),
      );
      if (bad >= 0 && bad !== current) setStep(bad);
      setError("Please check the highlighted questions.");
      return;
    }

    if (preview) {
      const target = redirectTarget(form, answers);
      if (target) setNote(`In the live form, people would now be sent to ${target}`);
      else if (form.afterSubmit.mode !== "message")
        setNote("The redirect link isn't set up yet, so people would see the thank-you message.");
      setDone(true);
      return;
    }

    // Hidden trap field: real people never see or fill it in.
    const website =
      ((e.currentTarget as unknown as HTMLFormElement).elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";

    setBusy(true);
    try {
      const result = await onSubmit?.(answers, { website });
      const target = result?.redirectUrl || redirectTarget(form, answers);
      if (target) {
        if (window.parent === window) {
          window.location.assign(target);
          return;
        }
        // Shown inside another website: WhatsApp and most sites refuse to open inside a frame (it shows
        // "refused to connect"). So open a new tab, and keep a button on the thank-you screen in case
        // the phone or browser blocks the new tab.
        setNext(target);
        try {
          window.open(target, "_blank", "noopener,noreferrer");
        } catch {
          /* the button below still works */
        }
      }
      setDone(true);
    } catch (err) {
      if ((err as { code?: string })?.code === "already") {
        // Say it clearly, so the person doesn't think the second try was saved.
        setAlready(true);
        setError("");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setError(err instanceof Error ? err.message : "Couldn't send your response. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const uploadApi = async (path: "sign" | "confirm", body: unknown) => {
    const res = await fetch(`/api/public/forms/${encodeURIComponent(form.slug)}/uploads/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error ?? "Couldn't upload the file. Please try again.");
    return data;
  };

  /** Sends one file straight to our file storage, then records it as this question's answer. */
  const uploadFile = async (f: FormField, file: File) => {
    clearError(f.id);
    const drop = () =>
      setFiles((m) => {
        const { [f.id]: _gone, ...rest } = m;
        return rest;
      });
    const fail = (message: string) => {
      drop();
      setErrors((e) => ({ ...e, [f.id]: message }));
    };
    if (preview) return fail("Uploading is switched off in the preview. It works on the live form.");
    if (file.size > MAX_FILE_BYTES) return fail("That file is over 5 MB. Choose a smaller one.");
    if (!FILE_TYPES[fileExt(file.name)]) return fail(`That type of file isn't allowed. ${FILE_HELP}`);

    setFiles((m) => ({ ...m, [f.id]: { name: file.name, progress: 0, busy: true } }));
    try {
      const ticket = await uploadApi("sign", { fieldId: f.id, name: file.name, size: file.size });
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", ticket.uploadUrl);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const progress = Math.round((e.loaded / e.total) * 100);
            setFiles((m) => ({ ...m, [f.id]: { name: file.name, progress, busy: true } }));
          }
        };
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The file couldn't be uploaded. Please try again."));
        xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
        const data = new FormData();
        data.append("file", file);
        data.append("api_key", ticket.apiKey);
        data.append("timestamp", String(ticket.timestamp));
        data.append("public_id", ticket.publicId);
        data.append("signature", ticket.signature);
        xhr.send(data);
      });
      const done = await uploadApi("confirm", { uploadId: ticket.uploadId });
      set(f.id, done.url);
      setFiles((m) => ({ ...m, [f.id]: { name: file.name, progress: 100, busy: false } }));
    } catch (err) {
      fail(err instanceof Error ? err.message : "Couldn't upload the file. Please try again.");
    }
  };

  const reset = () => {
    setFiles({});
    setAnswers({});
    setErrors({});
    setHints({});
    setDone(false);
    setAlready(false);
    setNote("");
    setNext("");
    setError("");
    setStep(0);
  };

  const simpleControl = (f: FormField) => {
    const id = `q-${f.id}`;
    const v = answers[f.id];
    const text = typeof v === "string" ? v : "";
    const invalid = !!errors[f.id];
    const aria = { "aria-invalid": invalid, "aria-describedby": invalid ? `${id}-error` : undefined };

    switch (f.type) {
      case "textarea":
        return (
          <textarea
            id={id}
            rows={4}
            maxLength={5000}
            value={text}
            placeholder={f.placeholder}
            onChange={(e) => set(f.id, filterInput("textarea", e.target.value))}
            className={`${inputCls} h-auto py-3`}
            {...aria}
          />
        );
      case "dropdown":
        return (
          <>
            <select id={id} value={text} onChange={(e) => set(f.id, e.target.value)} className={inputCls} {...aria}>
              <option value="">Select an option</option>
              {optionsFor(f).map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              {acceptsOther(f) && <option value={OTHER_VALUE}>{otherLabelOf(f)}</option>}
            </select>
            {acceptsOther(f) && text === OTHER_VALUE && otherBox(f)}
          </>
        );
      case "single":
      case "yesno":
        return (
          <div role="radiogroup" aria-labelledby={`${id}-label`} className="space-y-2">
            {optionsFor(f).map((o) => (
              <label key={o} className={`ef-label flex items-center gap-3 text-base ${INK}`}>
                <input
                  type="radio"
                  name={id}
                  checked={text === o}
                  onChange={() => set(f.id, o)}
                  style={{ accentColor: accent }}
                  className="size-4"
                />
                {o}
              </label>
            ))}
            {acceptsOther(f) && (
              <>
                <label className={`ef-label flex items-center gap-3 text-base ${INK}`}>
                  <input
                    type="radio"
                    name={id}
                    checked={text === OTHER_VALUE}
                    onChange={() => set(f.id, OTHER_VALUE)}
                    style={{ accentColor: accent }}
                    className="size-4"
                  />
                  {otherLabelOf(f)}
                </label>
                {text === OTHER_VALUE && otherBox(f)}
              </>
            )}
          </div>
        );
      case "multiple": {
        const picked = Array.isArray(v) ? v : [];
        return (
          <div role="group" aria-labelledby={`${id}-label`} className="space-y-2">
            {optionsFor(f).map((o) => (
              <label key={o} className={`ef-label flex items-center gap-3 text-base ${INK}`}>
                <input
                  type="checkbox"
                  checked={picked.includes(o)}
                  onChange={() => set(f.id, picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o])}
                  style={{ accentColor: accent }}
                  className="size-4"
                />
                {o}
              </label>
            ))}
            {acceptsOther(f) && (
              <>
                <label className={`ef-label flex items-center gap-3 text-base ${INK}`}>
                  <input
                    type="checkbox"
                    checked={picked.includes(OTHER_VALUE)}
                    onChange={() =>
                      set(f.id, picked.includes(OTHER_VALUE) ? picked.filter((x) => x !== OTHER_VALUE) : [...picked, OTHER_VALUE])
                    }
                    style={{ accentColor: accent }}
                    className="size-4"
                  />
                  {otherLabelOf(f)}
                </label>
                {picked.includes(OTHER_VALUE) && otherBox(f)}
              </>
            )}
          </div>
        );
      }
      case "file": {
        const st = files[f.id];
        return (
          <div>
            <input
              id={id}
              type="file"
              accept={FILE_ACCEPT}
              className="peer sr-only"
              disabled={st?.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void uploadFile(f, file);
              }}
              {...aria}
            />
            {st?.busy ? (
              <div role="status" className={`${inputCls} flex h-auto flex-col justify-center gap-2 py-3`}>
                <p className="truncate text-sm">
                  Uploading {st.name}… {st.progress}%
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                  <div className="h-full rounded-full transition-all" style={{ width: `${st.progress}%`, backgroundColor: accent }} />
                </div>
              </div>
            ) : text ? (
              <div className={`${inputCls} flex items-center justify-between gap-3`}>
                <span className="inline-flex min-w-0 items-center gap-2 text-sm">
                  <CheckCircle2 className="size-4 shrink-0" style={{ color: accent }} aria-hidden />
                  <span className="truncate">{st?.name || "File uploaded"}</span>
                </span>
                <button
                  type="button"
                  className="shrink-0 text-sm font-medium underline"
                  onClick={() => {
                    set(f.id, "");
                    setFiles((m) => {
                      const { [f.id]: _gone, ...rest } = m;
                      return rest;
                    });
                  }}
                >
                  Remove
                </button>
              </div>
            ) : (
              <label
                htmlFor={id}
                className={`${inputCls} flex cursor-pointer items-center gap-2 text-[color:var(--ef-placeholder,#6b7280)] peer-focus-visible:ring-2`}
              >
                <Upload className="size-4 shrink-0" aria-hidden /> Choose a file
              </label>
            )}
            <p className={`mt-1.5 text-xs ${HINT}`}>{FILE_HELP}</p>
          </div>
        );
      }
      default: {
        const attrs: React.InputHTMLAttributes<HTMLInputElement> =
          f.type === "tel"
            ? { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20 }
            : f.type === "number"
              ? { type: "text", inputMode: "decimal", maxLength: 20 }
              : f.type === "email"
                ? { type: "email", autoComplete: "email", autoCapitalize: "none", spellCheck: false, maxLength: 254 }
                : f.type === "url"
                  ? { type: "url", autoCapitalize: "none", spellCheck: false, maxLength: 2000 }
                  : f.type === "date"
                    ? { type: "date" }
                    : { type: "text", maxLength: 200 };
        return (
          <input
            id={id}
            value={text}
            placeholder={f.placeholder}
            onChange={(e) => setSimple(f, e.target.value)}
            className={inputCls}
            {...attrs}
            {...aria}
          />
        );
      }
    }
  };

const a = form.afterSubmit;

const homeUrl = process.env.NEXT_PUBLIC_APP_URL || "https://forms.eventflowafrica.com";

const wrapperStyle: CustomCSSProperties = {
  "--accent": accent,
  "--ef-ink": look.ink,
  "--ef-muted": look.muted,
  "--ef-line": look.line,
  "--ef-field": look.fieldBg,
  "--ef-fill": `color-mix(in srgb, ${look.ink} 6%, ${look.fieldBg})`,
  "--ef-placeholder": dark ? "rgba(255,255,255,0.4)" : "#9aa3b5",
  "--ef-error": dark ? "#fca5a5" : "#dc2626",
  "--ef-hint": dark ? "#fcd34d" : "#b45309",
  ...(look.label ? { "--ef-label": look.label } : {}),
  ...(form.style.labelFont && TEXT_FONTS[form.style.labelFont] ? { "--ef-label-font": TEXT_FONTS[form.style.labelFont].family } : {}),
  ...(form.style.inputFont && TEXT_FONTS[form.style.inputFont] ? { "--ef-input-font": TEXT_FONTS[form.style.inputFont].family } : {}),
  fontFamily: font.body,
  ...(dark ? { colorScheme: "dark" as const } : {}),
  ...(background
    ? {
        backgroundImage: `url(${background})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : look.pageBg
      ? { backgroundColor: look.pageBg }
      : {}),
};

  const brandLogo = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" className={`${LOGO_SIZES[form.style.logoSize].cls} w-auto max-w-[85%] object-contain object-left`} />
  );

  return (
    <div
      style={wrapperStyle}
      data-input={form.style.inputStyle}
      className={`ef-form ${background || look.pageBg ? "rounded-2xl p-4 sm:p-8" : ""}`}
    >
      <style>{FORM_CSS}</style>
      {fontsHref && (
        <>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
          <link rel="stylesheet" href={fontsHref} />
        </>
      )}
      <div
        className="relative overflow-hidden rounded-2xl shadow-xl shadow-black/5 ring-1 ring-black/5"
        style={{ backgroundColor: look.cardBg, color: look.ink }}
      >
        {header && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={header} alt="" className="block h-auto w-full" />
        )}

        {/* Time estimate, top right. Over a header image it gets its own dark chip so it stays readable. */}
        {header && takes && !done && (
          <div className="absolute right-3 top-3 z-10 rounded-full bg-black/60 px-3 py-1.5 text-white backdrop-blur-sm">{takes}</div>
        )}

        {/* Header band from the template design */}
        {look.banded && (
          <div style={{ background: look.headerBg, color: look.headerText }} className="px-6 py-8 sm:px-10 sm:py-10">
            {!header && takes && !done && <div className="mb-4 flex justify-end opacity-85">{takes}</div>}
            {showTopLogo && <div className="mb-6">{brandLogo}</div>}
            {form.kicker && <p className="text-xs font-semibold uppercase tracking-wider opacity-80">{form.kicker}</p>}
            {form.tagline && <p className="mt-2 text-[11px] font-bold uppercase tracking-wider opacity-70">{form.tagline}</p>}
            <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl" style={{ fontFamily: font.heading }}>
              {form.title || "Untitled form"}
            </h1>
            {form.description && <p className="mt-3 text-base opacity-85">{form.description}</p>}
          </div>
        )}

        <div className="p-6 sm:p-10">
          {!header && !look.banded && takes && !done && <div className={`mb-4 flex justify-end ${MUTED}`}>{takes}</div>}
          {!look.banded && showTopLogo && <div className="mb-8">{brandLogo}</div>}

          {done ? (
            <div role="status" className="py-6 text-center">
              <CheckCircle2 className="mx-auto size-12" style={{ color: accent }} aria-hidden />
              <h2 className={`mt-5 text-3xl font-semibold ${INK}`} style={{ fontFamily: font.heading }}>
                {a.heading || "Thank you!"}
              </h2>
              <p className={`mt-3 text-base ${MUTED}`}>{a.message}</p>
              {a.nextStep && <p className={`mt-4 text-base font-medium ${INK}`}>{a.nextStep}</p>}
              {next && (
                <a
                  href={next}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ backgroundColor: accent, color: onAccent }}
                  className="mt-6 inline-flex h-14 items-center rounded-xl px-8 text-base font-medium shadow-md transition hover:opacity-90"
                >
                  {/(^|\/\/)(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)/i.test(next) ? "Continue to WhatsApp" : "Continue"}
                </a>
              )}
              {note && (
                <p
                  className={`mx-auto mt-6 max-w-md rounded-lg px-4 py-3 text-sm ${
                    dark ? "bg-white/10 text-white" : "bg-[#eaf0fd] text-[#14246b]"
                  }`}
                >
                  {note}
                </p>
              )}
              {preview && (
                <button type="button" onClick={reset} className="mt-6 text-sm font-medium underline" style={{ color: accent }}>
                  Fill it out again
                </button>
              )}
            </div>
          ) : already ? (
            <div role="alert" className="py-6 text-center">
              <AlertCircle className="mx-auto size-12 text-amber-500" aria-hidden />
              <h2 className={`mt-5 text-3xl font-semibold ${INK}`} style={{ fontFamily: font.heading }}>
                You&apos;ve already responded
              </h2>
              <p className={`mx-auto mt-3 max-w-md text-base ${MUTED}`}>
                {(() => {
                  const ef = form.fields.find((x) => x.type === "email");
                  const mail = ef ? String(answers[ef.id] ?? "").trim() : "";
                  return mail
                    ? `We already have a response from ${mail}. This form accepts one response per person, so what you just sent was not saved.`
                    : "This form accepts one response per person, so what you just sent was not saved.";
                })()}
              </p>
              <p className={`mx-auto mt-3 max-w-md text-sm ${MUTED}`}>
                If you typed your email address wrongly, go back and correct it.
              </p>
              <button
                type="button"
                onClick={() => setAlready(false)}
                style={{ backgroundColor: accent, color: onAccent }}
                className="mt-6 inline-flex h-12 items-center rounded-xl px-6 text-base font-medium shadow-md transition hover:opacity-90"
              >
                Go back and change my email
              </button>
            </div>
          ) : (
            <form ref={formTop} noValidate onSubmit={submit}>
              {!look.banded && (
                <>
                  <h1 className={`text-3xl font-semibold leading-tight sm:text-4xl ${INK}`} style={{ fontFamily: font.heading }}>
                    {form.title || "Untitled form"}
                  </h1>
                  {form.description && <p className={`mt-3 text-base ${MUTED}`}>{form.description}</p>}
                </>
              )}

              {multi && (
                <div className="mt-6">
                  <p className={`text-sm ${MUTED}`}>
                    {form.presentation === "card" ? "Question" : "Step"} {current + 1} of {pages.length}
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Progress"
                    aria-valuemin={1}
                    aria-valuemax={pages.length}
                    aria-valuenow={current + 1}
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: dark ? "rgba(255,255,255,0.15)" : "#e3e8f0" }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${((current + 1) / pages.length) * 100}%`, backgroundColor: accent }}
                    />
                  </div>
                </div>
              )}

              <div className={`${look.banded && !multi ? "" : "mt-8 "}space-y-6`}>
                {page.map((f) => {
                  if (f.type === "heading") {
                    return (
                      <div key={f.id} className="pt-2">
                        <h2 className={`text-xl font-semibold ${INK}`} style={{ fontFamily: font.heading }}>
                          {f.label}
                        </h2>
                        {f.description && <p className={`mt-1 text-sm ${MUTED}`}>{f.description}</p>}
                      </div>
                    );
                  }

                  const Icon = ICONS[f.type];
                  const title = (
                    <span className="inline-flex items-center gap-2">
                      {form.showIcons && <Icon className="size-4 shrink-0" style={{ color: accent }} aria-hidden />}
                      {f.label}
                      {f.required && <span className={ERR}>*</span>}
                    </span>
                  );
                  const composite = f.type === "name" || f.type === "address";

                  return (
                    <div key={f.id}>
                      {composite ? (
                        <p id={`q-${f.id}-label`} className={`mb-2 text-base font-medium ${INK}`}>
                          {title}
                        </p>
                      ) : (
                        <label id={`q-${f.id}-label`} htmlFor={`q-${f.id}`} className={`ef-label mb-2 block text-base font-medium ${INK}`}>
                          {title}
                        </label>
                      )}
                      {f.description && <p className={`-mt-1 mb-2 text-sm ${MUTED}`}>{f.description}</p>}

                      {f.type === "name" ? (
                        <NameField f={f} answers={answers} errors={errors} hints={hints} setPart={setPart} />
                      ) : f.type === "address" ? (
                        <AddressField f={f} answers={answers} errors={errors} hints={hints} setPart={setPart} />
                      ) : (
                        <>
                          {simpleControl(f)}
                          {errors[f.id] ? (
                            <p id={`q-${f.id}-error`} role="alert" className={`mt-1.5 text-sm ${ERR}`}>
                              {errors[f.id]}
                            </p>
                          ) : hints[f.id] ? (
                            <p role="status" className={`mt-1.5 text-xs ${HINT}`}>
                              {hints[f.id]}
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {!preview && (
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="absolute -left-[9999px] size-px opacity-0"
                />
              )}

              {error && (
                <p
                  role="alert"
                  className={`mt-6 rounded-lg px-4 py-3 text-sm ${dark ? "bg-red-500/15 text-red-200" : "bg-red-50 text-red-700"}`}
                >
                  {error}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-4">
                {multi && current > 0 && (
                  <button
                    type="button"
                    onClick={() => go(current - 1)}
                    className={`inline-flex h-14 items-center gap-2 rounded-xl border border-[color:var(--ef-line,#e3e8f0)] px-6 text-base font-medium transition hover:opacity-80 ${INK}`}
                  >
                    <ArrowLeft className="size-4" aria-hidden /> Back
                  </button>
                )}
                {current < lastStep ? (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={uploading}
                    style={{ backgroundColor: accent, color: onAccent }}
                    className="inline-flex h-14 items-center gap-2 rounded-xl px-8 text-base font-medium shadow-md transition hover:opacity-90 disabled:opacity-60"
                  >
                    Next <ArrowRight className="size-4" aria-hidden />
                  </button>
                ) : (
                  <>
                    <button
                      type="submit"
                      disabled={busy || uploading}
                      style={{ backgroundColor: accent, color: onAccent }}
                      className="inline-flex h-14 items-center rounded-xl px-8 text-base font-medium shadow-md transition hover:opacity-90 disabled:opacity-60"
                    >
                      {busy ? "Sending…" : uploading ? "Uploading file…" : form.submitText || "Submit"}
                    </button>
                    {securityCheck}
                  </>
                )}
              </div>
            </form>
          )}

          {showBrand && (
            <div className="mt-10 flex justify-center border-t border-[color:var(--ef-line,#e3e8f0)] pt-6">
              <a
                href={homeUrl}
                target="_blank"
                rel="noopener"
                aria-label="Powered by EventFlow. Visit the EventFlow home page"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 ${MUTED}`}
              >
                <span>Powered by</span>
                <Logo tone={dark ? "light" : "dark"} href={null} heightClass={dark ? "h-14" : "h-12"} />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}