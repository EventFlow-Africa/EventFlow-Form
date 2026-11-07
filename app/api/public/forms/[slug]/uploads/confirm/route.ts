import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { confirmUpload } from "@/lib/uploads";

/** The browser says the file reached Cloudinary. We check it really did, then count it. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    let body: { uploadId?: unknown };
    try {
      body = (await request.json()) as { uploadId?: unknown };
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    return NextResponse.json(await confirmUpload(slug, body.uploadId));
  } catch (err) {
    return failure(err, "Couldn't finish the upload. Please try again.");
  }
}