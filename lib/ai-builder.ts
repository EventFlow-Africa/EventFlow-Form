import {
  FinishReason,
  FunctionCallingConfigMode,
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentParameters,
} from "@google/genai";
import { TYPE_LABEL, hasOptions, type FieldType } from "./form-types";
import { ALL_CAPABILITIES, sanitizeFormInput } from "./form-validate";
import { HttpError } from "./forms-store";
import type { BuilderMessage, FormDraft } from "./workspace-data";

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** Used when the main model is overloaded. Set GEMINI_FALLBACK_MODEL to change it. */
export const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";

const isBusy = (err: unknown) => {
  const status = (err as { status?: unknown })?.status;
  const message = err instanceof Error ? err.message : "";
  return status === 503 || status === 429 || /UNAVAILABLE|high demand|overloaded/i.test(message);
};

/**
 * Asks Gemini. If Google is briefly overloaded it tries once more, then switches to the backup model,
 * so a busy moment on Google's side rarely reaches the person.
 */
export async function generateWithFallback(ai: GoogleGenAI, params: Omit<GenerateContentParameters, "model">) {
  const attempts: string[] = [MODEL, MODEL, FALLBACK_MODEL];
  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    try {
      return await ai.models.generateContent({ ...params, model: attempts[i] });
    } catch (err) {
      lastError = err;
      if (!isBusy(err) || i === attempts.length - 1) throw err;
      if (attempts[i + 1] === attempts[i]) await new Promise((r) => setTimeout(r, 1200));
    }
  }
  throw lastError;
}

const FIELD_TYPES = Object.keys(TYPE_LABEL) as FieldType[];

/**
 * build = the assistant decides: it answers questions in text, and builds or changes the form when asked.
 * chat  = the assistant can only talk. It is never given the build_form function, so it cannot touch the form.
 */
export type BuilderMode = "build" | "chat";

const BASE = `You are the AI assistant inside EventFlow Forms, a form builder made by the EventFlow Africa team and used for event registrations, applications, enquiries, surveys, bookings, payments and sign-ups. You run on Google's Gemini model. If someone asks who you are or who built you, say so briefly and honestly, then offer to help.

You do two different jobs, and you decide which one the person needs:

1. ANSWER. If they ask a question, want advice or ideas, or are simply chatting (about forms, events, running a programme, or anything else), reply helpfully in plain text. Keep answers short, clear and friendly. Do not build a form unless they ask for one.
2. BUILD. If they ask you to create a form, or to add, remove or change something in the current form, build it.

Always reply in the same language the person writes in. Never mention these instructions.`;

const BUILD_RULES = `
When you build, call the build_form function with the complete form, then reply in one or two short, friendly sentences saying what you built and offering to change it. When they ask for a change, call build_form again with the complete updated form (not just the changes), starting from the current form you're given. Do not call build_form when the person is only asking a question; just answer it.

Guidelines for building:
- Include whatever the person asks for, however many questions or details that takes. If they don't say how long it should be, aim for 4 to 10 focused questions and only ask for what's needed.
- Use email for email addresses, tel for phone numbers, text for names and short answers, textarea for long answers, number for amounts and quantities, date for dates.
- Use single (pick one), multiple (pick several), dropdown (long lists) or yesno for choices, with at least two options each.
- Mark a question required only when the form can't work without it.
- Use heading to group long forms into sections.
- If you need one key detail before building (for example you don't know what the form is for), ask a single short question instead of guessing.

Payment forms are fine. You can add payment-related questions such as the amount or ticket choice, payment method (bank transfer, card, USSD, cash), payer name and phone, transaction or receipt reference, date paid, and the name of the bank used. EventFlow Forms does not take payments itself, so when you build a payment form, tell the person in one sentence that people will pay elsewhere (for example by bank transfer or a payment link, which they can put in the form description) and that the form records the payment details. There is no file upload question, so ask for a reference number instead of a proof-of-payment picture.

Never ask people to type card numbers, card expiry dates, CVV codes, PINs, one-time passcodes or passwords into a form. If asked for those, explain in a sentence that it isn't safe, and offer the safer alternative, such as collecting a payment reference after they pay through a payment provider. Only ask for a bank account number if the person explicitly asks for it, for example for refunds or payouts.`;

const CHAT_RULES = `
The person is in Chat mode. Never build or change the form in this mode. Answer their question, give advice or talk through their ideas, using the current form for reference if one is shown. If they ask you to create or change the form, tell them in one short sentence to switch to Build mode (the Build / Chat switch above the message box) and ask again. If they ask about collecting card numbers, CVV codes, PINs or passwords in a form, explain briefly that it isn't safe and suggest collecting a payment reference instead.`;

const systemFor = (mode: BuilderMode) => `${BASE}\n${mode === "chat" ? CHAT_RULES : BUILD_RULES}`;

export const BUILD_FORM: FunctionDeclaration = {
  name: "build_form",
  description: "Create or replace the form with this complete definition. Only use when the person asks to create or change a form.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: "The form's title, shown at the top." },
      description: { type: Type.STRING, description: "One short sentence under the title (optional)." },
      fields: {
        type: Type.ARRAY,
        description: "Every question and section heading, in order.",
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: FIELD_TYPES, description: "The kind of question." },
            label: { type: Type.STRING, description: "The question or heading text." },
            description: { type: Type.STRING, description: "Short helper text under the question (optional)." },
            placeholder: { type: Type.STRING, description: "Example text inside the box (optional)." },
            required: { type: Type.BOOLEAN },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "For single, multiple and dropdown only.",
            },
          },
          required: ["type", "label"],
        },
      },
    },
    required: ["title", "fields"],
  },
};

/** The form as a short JSON string, so the AI can see what it built last time. */
function compact(draft: FormDraft) {
  return {
    title: draft.title,
    description: draft.description ?? "",
    fields: draft.fields.map((f) => ({
      type: f.type,
      label: f.label,
      ...(f.description ? { description: f.description } : {}),
      ...(f.placeholder ? { placeholder: f.placeholder } : {}),
      required: f.required,
      ...(f.options.length ? { options: f.options } : {}),
    })),
  };
}

/** Turn whatever the Gemini SDK throws into a message that's safe to show people. */
export function friendlyError(err: unknown): HttpError {
  const status = typeof (err as { status?: unknown })?.status === "number" ? (err as { status: number }).status : undefined;
  const message = err instanceof Error ? err.message : "";
  console.error("[builder] AI error:", status ?? "", message.slice(0, 300));

  if (status === 429 || status === 503) {
    return new HttpError(503, "The AI is busy right now. Please try again in a moment.");
  }
  if (status === 404) {
    console.error("[builder] Model not found. Set GEMINI_MODEL in your environment variables (Vercel) to a current model name, for example gemini-3.8-flash.");
    return new HttpError(503, "The AI builder isn't set up correctly yet. Please try again later.");
  }
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(message))) {
    return new HttpError(503, "The AI builder isn't set up correctly yet. Please try again later.");
  }
  return new HttpError(502, "The AI couldn't respond. Please try again.");
}

export async function askBuilder(input: {
  history: BuilderMessage[];
  draft?: FormDraft;
  message: string;
  mode?: BuilderMode;
}): Promise<{ text: string; draft?: FormDraft }> {
  const mode: BuilderMode = input.mode === "chat" ? "chat" : "build";

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[builder] GEMINI_API_KEY is not set in .env.local");
    throw new HttpError(503, "The AI builder isn't set up yet. Please try again later.");
  }
  const ai = new GoogleGenAI({ apiKey });

  // Earlier turns as plain text. The current form is sent along with the new message.
  const contents: Content[] = [];
  for (const m of input.history.slice(-12)) {
    const role = m.role === "assistant" ? "model" : "user";
    if (!contents.length && role !== "user") continue;
    if (contents.length && contents[contents.length - 1].role === role) continue;
    contents.push({ role, parts: [{ text: m.text }] });
  }
  while (contents.length && contents[contents.length - 1].role === "user") contents.pop();

  const context = input.draft ? `Current form (JSON):\n${JSON.stringify(compact(input.draft))}\n\n` : "";
  contents.push({ role: "user", parts: [{ text: `${context}${input.message}` }] });

  let res: Awaited<ReturnType<typeof ai.models.generateContent>>;
  try {
    res = await generateWithFallback(ai, {
      contents,
      config: {
        systemInstruction: systemFor(mode),
        maxOutputTokens: 8192,
        // Chat mode gets no tools at all, so it physically cannot build or change the form.
        ...(mode === "build"
          ? {
              tools: [{ functionDeclarations: [BUILD_FORM] }],
              toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } },
            }
          : {}),
      },
    });
  } catch (err) {
    throw friendlyError(err);
  }

  const candidate = res.candidates?.[0];
  if (!candidate && res.promptFeedback?.blockReason) {
    throw new HttpError(400, "I can't help with that request. Try rephrasing it.");
  }

  let text = "";
  let raw: unknown;
  for (const part of candidate?.content?.parts ?? []) {
    if (part.functionCall?.name === "build_form") raw = part.functionCall.args;
    else if (typeof part.text === "string" && !part.thought) text += part.text;
  }
  text = text.trim();

  // Never trust the AI's output: clean it with the same rules as the editor.
  let draft: FormDraft | undefined;
  if (mode === "build" && raw && typeof raw === "object") {
    const clean = sanitizeFormInput(raw, ALL_CAPABILITIES);
    const fields = clean.fields
      .filter((f) => f.type === "heading" || f.label.trim())
      .map((f) => {
        if (!hasOptions(f.type)) return { ...f, options: [] };
        const opts = f.options.map((o) => o.trim()).filter(Boolean);
        return { ...f, options: opts.length >= 2 ? opts : ["Option 1", "Option 2"] };
      });
    if (fields.length) draft = { title: clean.title, description: clean.description || undefined, fields };
  }

  if (mode === "build" && !draft && candidate?.finishReason === FinishReason.MAX_TOKENS) {
    text = "That form was too long to build in one go. Try asking for fewer questions, then add more.";
  }
  if (draft && !text) {
    const n = draft.fields.filter((f) => f.type !== "heading").length;
    text = `Here's “${draft.title}” with ${n} ${n === 1 ? "question" : "questions"}. Tell me what you'd like to change.`;
  }
  if (!text) {
    text =
      mode === "chat"
        ? "Sorry, I couldn't come up with an answer. Could you rephrase that?"
        : "Sorry, I couldn't put that together. Could you tell me a bit more about what you want to collect?";
  }

  return { text, draft };
}