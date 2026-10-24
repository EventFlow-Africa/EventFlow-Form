import { NextResponse } from "next/server";
import { TEMPLATES, type TemplateData } from "@/lib/email-templates";
import { sendTransactional } from "@/lib/transactional";

/*
  DEVELOPMENT ONLY. Answers 404 in production.
    /api/dev/emails/welcome              shows the email in the browser
    /api/dev/emails/welcome?format=text  shows the plain-text version
    /api/dev/emails/welcome?send=1       sends it to the address in EMAIL_DEV_TO (and nobody else)
*/

const SAMPLES: { [K in keyof TemplateData]: TemplateData[K] } = {
  verifyEmail: { name: "Ada Okafor", url: "http://localhost:3000/verify-email/confirm?code=SAMPLE" },
  welcome: { name: "Ada Okafor" },
  passwordReset: { name: "Ada Okafor", url: "http://localhost:3000/reset-password?code=SAMPLE" },
  googleSignInHint: { name: "Ada Okafor" },
  passwordChanged: { name: "Ada Okafor" },
};

export async function GET(request: Request, { params }: { params: Promise<{ template: string }> }) {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });

  const name = (await params).template as keyof TemplateData;
  if (!Object.hasOwn(TEMPLATES, name)) {
    return NextResponse.json({ error: `Unknown template. Choose one of: ${Object.keys(TEMPLATES).join(", ")}` }, { status: 404 });
  }

  const url = new URL(request.url);

  if (url.searchParams.get("send") === "1") {
    const to = process.env.EMAIL_DEV_TO?.trim();
    if (!to) return NextResponse.json({ error: "Set EMAIL_DEV_TO in .env.local first, so test emails only go to you." }, { status: 400 });
    const result = await sendTransactional({ template: name, to, data: SAMPLES[name] as never });
    return NextResponse.json({ result, sentTo: to });
  }

  const { subject, text, html } = TEMPLATES[name](SAMPLES[name] as never);
  if (url.searchParams.get("format") === "text") {
    return new NextResponse(`Subject: ${subject}\n\n${text}`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}