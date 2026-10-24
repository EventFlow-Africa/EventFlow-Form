export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** `permanent` means retrying won't help (bad address, bad key). */
export class EmailError extends Error {
  constructor(
    message: string,
    public permanent: boolean,
  ) {
    super(message);
  }
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  /** One-click unsubscribe address (shown by Gmail, Outlook and others) */
  unsubscribeUrl?: string;
  idempotencyKey?: string;
}) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new EmailError("Email sending isn't configured.", true);

  // While developing, EMAIL_DEV_TO sends EVERY email to one address (yours) so real people are never emailed.
  // It is ignored in production.
  const devTo = process.env.NODE_ENV !== "production" ? process.env.EMAIL_DEV_TO?.trim() : "";
  const to = devTo || input.to;
  const subject = devTo ? `[to: ${input.to}] ${input.subject}` : input.subject;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Stops a retry from sending the same email twice.
      ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html: input.html,
      text: input.text,
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      ...(input.unsubscribeUrl
        ? {
            headers: {
              "List-Unsubscribe": `<${input.unsubscribeUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { message?: string } | null;
  const permanent = res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 408;
  throw new EmailError(data?.message ?? `The email provider returned an error (${res.status}).`, permanent);
}