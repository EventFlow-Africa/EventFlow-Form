import { NextResponse } from "next/server";
import type { MediaKind } from "@/lib/form-types";
import { readFormMedia } from "@/lib/forms-store";

const KINDS = ["logo", "header", "background", "share"];

/** Public: shows a form's design images (logo, header, background, link-preview picture). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  if (!KINDS.includes(kind)) return new NextResponse("Not found", { status: 404 });

  const media = await readFormMedia(id, kind as MediaKind);
  if (!media) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(new Uint8Array(media.data), {
    headers: {
      "Content-Type": media.mime,
      // The address ends in ?v=<time>, so a new upload gets a new address and old copies can be kept for a long time.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}