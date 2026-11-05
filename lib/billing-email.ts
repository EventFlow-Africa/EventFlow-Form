import { sendEmail, isEmailConfigured } from "./email";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const billingUrl = () => `${appUrl()}/dashboard/billing`;
const dateText = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function render(heading: string, lines: string[], button: string) {
  const text = `${heading}\n\n${lines.join("\n\n")}\n\n${button}: ${billingUrl()}\n\nEventFlow Forms`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0b1437">
<h1 style="font-size:20px;margin:0 0 16px">${esc(heading)}</h1>
${lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 14px">${esc(l)}</p>`).join("")}
<p style="margin:24px 0"><a href="${billingUrl()}" style="background:#14246b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;display:inline-block">${esc(button)}</a></p>
<p style="font-size:13px;color:#5b6478">EventFlow Forms</p></div>`;
  return { text, html };
}

/** Billing emails never block a payment: if one can't be sent, the error is logged and the work carries on. */
async function send(to: string, subject: string, body: { text: string; html: string }, key: string) {
  if (!to || !isEmailConfigured()) return;
  try {
    await sendEmail({ to, subject, ...body, idempotencyKey: key });
  } catch (err) {
    console.error("[billing-email] couldn't send:", subject, err instanceof Error ? err.message : err);
  }
}

export const paymentReceivedEmail = (to: string, p: { plan: string; amount: string; renewsOn: Date; reference: string }) =>
  send(
    to,
    `Payment received: ${p.plan} plan`,
    render("Thank you. Your payment was received.", [
      `Your ${p.plan} plan is now active. You paid ${p.amount}.`,
      `It stays active until ${dateText(p.renewsOn)}. We'll remind you before it ends.`,
    ], "View your plan"),
    `pay-${p.reference}`,
  );

export const planEndingEmail = (to: string, p: { plan: string; endsOn: Date; stage: number; uid: string; switchTo?: string }) =>
  send(
    to,
    p.stage >= 2 ? `Your ${p.plan} plan ends tomorrow` : `Your ${p.plan} plan ends soon`,
    render(p.stage >= 2 ? `Your ${p.plan} plan ends tomorrow.` : `Your ${p.plan} plan ends on ${dateText(p.endsOn)}.`, [
      p.switchTo
        ? `You asked to switch to ${p.switchTo}. When this plan ends, pay for ${p.switchTo} to carry on.`
        : "To keep your plan, pay again before it ends. Your forms and responses stay safe either way.",
      "If you do nothing, your account moves to the Free plan.",
    ], "Renew my plan"),
    `ending-${p.uid}-${p.endsOn.getTime()}-${p.stage}`,
  );

export const planEndedEmail = (to: string, p: { plan: string; endsOn: Date; uid: string; switchTo?: string }) =>
  send(
    to,
    `Your ${p.plan} plan has ended`,
    render(`Your ${p.plan} plan has ended.`, [
      "Your account is now on the Free plan. Your forms and responses are all still there.",
      p.switchTo ? `Pay for ${p.switchTo} whenever you're ready to continue on it.` : "You can upgrade again whenever you like.",
    ], "See plans"),
    `ended-${p.uid}-${p.endsOn.getTime()}`,
  );