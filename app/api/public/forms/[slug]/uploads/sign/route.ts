import { NextResponse } from "next/server";
import { failure } from "@/lib/api-auth";
import { prepareUpload } from "@/lib/uploads";

/** A form asks for permission to upload one file. Public: anyone filling in a published form can ask. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    return NextResponse.json(await prepareUpload(slug, body, ip));
  } catch (err) {
    return failure(err, "Couldn't start the upload. Please try again.");
  }
}