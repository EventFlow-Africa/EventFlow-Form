import { NextResponse } from "next/server";
import { readFormMedia } from "@/lib/forms-store";
import type { MediaKind } from "@/lib/form-types";

const KINDS = ["logo", "header", "background"];

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  if (!KINDS.includes(kind)) return new NextResponse(null, { status: 404 });

  const media = await readFormMedia(id, kind as MediaKind);
  if (!media) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(media.data), {
    headers: {
      "Content-Type": media.mime,
      // The ?v= number changes on every upload, so browsers can keep the image for a year.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}