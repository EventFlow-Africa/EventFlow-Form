import { NextResponse } from "next/server";
import { authorize, failure } from "@/lib/api-auth";
import { getFormForEditor, removeFormMedia, saveFormMedia } from "@/lib/forms-store";
import type { MediaKind } from "@/lib/form-types";
import { sniffMime } from "@/lib/sniff";

const KINDS = ["logo", "header", "background"];
const MAX_BYTES = 900_000; // the browser shrinks images below this

export async function PUT(request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  const { id, kind } = await params;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: "Invalid request." }, { status: 404 });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 100_000) {
    return NextResponse.json({ error: "That image is too large." }, { status: 413 });
  }

  let body: FormData;
  try {
    body = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const file = body.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Choose an image first." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That image is too large." }, { status: 413 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime || mime === "application/pdf") {
    return NextResponse.json({ error: "Upload a PNG, JPG or WebP image." }, { status: 400 });
  }

  try {
    // A form has a logo or a header image, never both.
    if (kind === "logo" || kind === "header") {
      const found = await getFormForEditor(auth.workspaceId, id);
      if (!found) return NextResponse.json({ error: "Form not found." }, { status: 404 });
      if (kind === "logo" && found.form.headerImageUrl) {
        return NextResponse.json({ error: "Remove the header image first to add a logo." }, { status: 409 });
      }
      if (kind === "header" && found.form.logoUrl) {
        return NextResponse.json({ error: "Remove the logo first to add a header image." }, { status: 409 });
      }
    }
    return NextResponse.json(await saveFormMedia(auth.workspaceId, id, kind as MediaKind, Buffer.from(bytes), mime));
  } catch (err) {
    return failure(err, "Couldn't save the image. Please try again.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  const { id, kind } = await params;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: "Invalid request." }, { status: 404 });

  try {
    await removeFormMedia(auth.workspaceId, id, kind as MediaKind);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "Couldn't remove the image. Please try again.");
  }
}