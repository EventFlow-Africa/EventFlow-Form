import { NextResponse } from "next/server";
import { importForm } from "@/lib/ai-import";
import { authorize, failure } from "@/lib/api-auth";
import { after } from "next/server";
import { assertQuota, recordUse } from "@/lib/builder-store";
import { textFromFormLink } from "@/lib/import-link";
import { checkLinkImportLimit } from "@/lib/rate-limit";

const MAX_FILE = 4 * 1024 * 1024;
const MAX_TEXT = 20_000;
const MAX_LINK = 2000;

/** Check what the file really is, whatever it's called. */
function sniff(b: Uint8Array): string | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length > 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  )
    return "image/webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  return null;
}

export async function POST(request: Request) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE + 200_000) {
    return NextResponse.json({ error: "That file is too large. The limit is 4 MB." }, { status: 413 });
  }

  let body: FormData;
  try {
    body = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // A link to a public form on another platform (Google Forms, Zoho Forms, Jotform and so on).
  const rawLink = body.get("url");
  const link = typeof rawLink === "string" ? rawLink.trim() : "";
  if (link.length > MAX_LINK) {
    return NextResponse.json({ error: "That link is too long." }, { status: 400 });
  }

  const rawText = body.get("text");
  const text = typeof rawText === "string" ? rawText.trim() : "";
  if (text.length > MAX_TEXT) {
    return NextResponse.json({ error: "That text is too long. Paste up to 20,000 characters." }, { status: 400 });
  }

  let file: { mimeType: string; data: string } | undefined;
  const upload = body.get("file");
  if (!link && upload instanceof File && upload.size > 0) {
    if (upload.size > MAX_FILE) {
      return NextResponse.json({ error: "That file is too large. The limit is 4 MB." }, { status: 413 });
    }
    const bytes = new Uint8Array(await upload.arrayBuffer());
    const mimeType = sniff(bytes);
    if (!mimeType) {
      return NextResponse.json({ error: "Upload a PNG, JPG, WebP or PDF file." }, { status: 400 });
    }
    file = { mimeType, data: Buffer.from(bytes).toString("base64") };
  }

  if (!link && !file && !text) {
    return NextResponse.json({ error: "Paste a link, upload a file or paste the questions first." }, { status: 400 });
  }

  try {
    // The daily limit and the "too quick" check happen at the same time.
    const [, retryAfter] = await Promise.all([assertQuota(auth.userId), link ? checkLinkImportLimit(auth.userId) : Promise.resolve(0)]);

    let content: { text?: string; file?: { mimeType: string; data: string } } = { text: text || undefined, file };

    if (link) {
      if (retryAfter > 0) {
        return NextResponse.json(
          { error: "You're importing too quickly. Please wait a few minutes and try again." },
          { status: 429, headers: { "Retry-After": String(retryAfter) } },
        );
      }
      // Opens the public form page (safely, only on listed platforms) and turns it into text for the AI.
      const page = await textFromFormLink(link);
      content = { text: page.text };
    }

    const t0 = Date.now();
    const result = await importForm(content);
    console.log(`[import] done in ${Date.now() - t0} ms`);
    after(() => recordUse(auth.userId).catch(() => {})); // counted after the answer is sent
    return NextResponse.json(result);
  } catch (err) {
    return failure(err, "Couldn't import that form. Please try again.");
  }
}