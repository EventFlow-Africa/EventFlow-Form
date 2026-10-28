/*
  Every account email (not the form-respondent ones) is written here, so they all look the same.
  Place at: lib/email-templates.ts
  Add a new email: add its data shape to TemplateData and its function to TEMPLATES.
*/

import { BRAND } from "./brand";

export type Rendered = { subject: string; text: string; html: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
/** Email apps need a full public address, and many ignore SVG, so this uses your PNG logo. */
const logo = () => process.env.EMAIL_LOGO_URL || `${appUrl()}${BRAND.logos.onLight.src}`;
/** One line only: a line break in a subject would let someone add extra email headers. */
const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim().slice(0, 200);
/** Links in these emails are only ever web addresses. */
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : appUrl());
const first = (name: string) => name.trim().split(/\s+/)[0] || "";

function layout(o: {
  subject: string;
  preheader: string;
  title: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  note?: string;
}): Rendered {
  const support = process.env.SUPPORT_EMAIL;
  const url = o.button ? safeUrl(o.button.url) : "";

  const text = [
    o.title,
    "",
    ...o.paragraphs.flatMap((p) => [p, ""]),
    ...(o.button ? [`${o.button.label}: ${url}`, ""] : []),
    ...(o.note ? [o.note, ""] : []),
    "--",
    "You're receiving this because you have an EventFlow Forms account.",
    ...(support ? [`Questions? ${support}`] : []),
  ].join("\n");

  // Logo is 4:1 (640x160), shown at 160x40.
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f6f8fc">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;border:1px solid #e3e8f0">
<tr><td style="padding:32px 32px 8px"><img src="${esc(logo())}" alt="${esc(BRAND.name)}" width="160" height="40" style="display:block;border:0;height:auto;max-width:160px"></td></tr>
<tr><td style="padding:16px 32px 32px;font-family:Arial,Helvetica,sans-serif;color:#0b1437">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3">${esc(o.title)}</h1>
${o.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#0b1437">${esc(p)}</p>`).join("\n")}
${
  o.button
    ? `<p style="margin:24px 0"><a href="${esc(url)}" style="display:inline-block;background:#14246b;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:10px">${esc(o.button.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#5b6478">If the button doesn't work, copy this link into your browser:<br><a href="${esc(url)}" style="color:#2a55d4;word-break:break-all">${esc(url)}</a></p>`
    : ""
}
${o.note ? `<p style="margin:0;font-size:14px;line-height:1.5;color:#5b6478">${esc(o.note)}</p>` : ""}
</td></tr></table>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6b7280;margin:16px 0 0">You're receiving this because you have an EventFlow Forms account.${support ? ` Questions? <a href="mailto:${esc(support)}" style="color:#6b7280">${esc(support)}</a>` : ""}</p>
</td></tr></table></body></html>`;

  return { subject: clean(o.subject), text, html };
}

/** What each email needs. Phases 2 to 5 add more entries here. */
export type TemplateData = {
  verifyEmail: { name: string; url: string };
  welcome: { name: string };
  passwordReset: { name: string; url: string };
  googleSignInHint: { name: string };
  passwordChanged: { name: string };
};

export const TEMPLATES: { [K in keyof TemplateData]: (d: TemplateData[K]) => Rendered } = {
  verifyEmail: ({ name, url }) =>
    layout({
      subject: "Confirm your email for EventFlow Forms",
      preheader: "One click and you're in.",
      title: `Confirm your email${first(name) ? `, ${first(name)}` : ""}`,
      paragraphs: ["Thanks for signing up. Please confirm your email address so we can finish setting up your account."],
      button: { label: "Confirm my email", url },
      note: "If you didn't create an account, you can ignore this email.",
    }),

  welcome: ({ name }) =>
    layout({
      subject: `Welcome to EventFlow Forms, ${first(name) || "there"}`,
      preheader: "Three quick steps to your first published form.",
      title: `Welcome, ${first(name) || "there"}!`,
      paragraphs: [
        "Your workspace is ready. Here's the quickest way to get going:",
        "1. Start from a template, or describe your form to our AI.",
        "2. Publish it.",
        "3. Share the link or QR code with the people you want to hear from.",
      ],
      button: { label: "Create your first form", url: `${appUrl()}/dashboard` },
    }),

  passwordReset: ({ name, url }) =>
    layout({
      subject: "Reset your EventFlow Forms password",
      preheader: "Choose a new password.",
      title: `Reset your password${first(name) ? `, ${first(name)}` : ""}`,
      paragraphs: [
        "We got a request to reset the password for your account. Press the button to choose a new one.",
        "This link can be used once and expires soon.",
      ],
      button: { label: "Choose a new password", url },
      note: "If you didn't ask for this, you can ignore this email. Your password won't change.",
    }),

  googleSignInHint: ({ name }) =>
    layout({
      subject: "Sign in to EventFlow Forms with Google",
      preheader: "Your account uses Google to sign in.",
      title: `Use Google to sign in${first(name) ? `, ${first(name)}` : ""}`,
      paragraphs: [
        "Someone asked to reset the password for this email address. Your account signs in with Google, so there is no password to reset.",
        "Press the button, then choose \"Continue with Google\" on the sign-in page.",
      ],
      button: { label: "Go to sign in", url: `${appUrl()}/login` },
      note: "If you didn't ask for this, you can ignore this email.",
    }),

  passwordChanged: ({ name }) =>
    layout({
      subject: "Your EventFlow Forms password was changed",
      preheader: "A quick safety notice about your account.",
      title: `Your password was changed${first(name) ? `, ${first(name)}` : ""}`,
      paragraphs: ["The password for your EventFlow Forms account was just changed."],
      button: { label: "This wasn't me. Reset my password", url: `${appUrl()}/forgot-password` },
      note: "If you made this change, there's nothing more to do.",
    }),
};