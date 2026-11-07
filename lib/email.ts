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

/**
 * The "From" line. The address always stays ours (EMAIL_FROM), because mail pretending to come from
 * someone's Gmail is rejected. Only the name people see changes.
 */
function fromHeader(base: string, name?: string) {
  const clean = (name ?? "")
    .replace(/["<>\\\r\n,;]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  if (!clean) return base;
  const m = base.match(/<([^<>]+)>\s*$/);
  const address = (m ? m[1] : base).trim();
  return `"${clean}" <${address}>`;
}

export async function sendEmail(input: {
  /** One address, or several (they all get the same email in one go). */
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  /** The name people see as the sender. Defaults to the name in EMAIL_FROM. */
  fromName?: string;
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
  const list = Array.isArray(input.to) ? input.to : [input.to];
  const to = devTo ? [devTo] : list;
  const subject = devTo ? `[to: ${list.join(", ")}] ${input.subject}` : input.subject;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Stops a retry from sending the same email twice.
      ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: fromHeader(from, input.fromName),
      to,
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