import { NextResponse } from "next/server";
import { authorize } from "@/lib/api-auth";
import { fieldsFromTemplate, newField } from "@/lib/form-types";
import { sanitizeFormInput } from "@/lib/form-validate";
import { FormLimitError, createForm } from "@/lib/forms-store";
import { USE_CASES } from "@/lib/onboarding";
import { capabilitiesFor } from "@/lib/plans";
import { designIdForTemplate } from "@/lib/form-designs";
import { getTemplate } from "@/lib/templates";
import { getUserProfile } from "@/lib/user-profile";

export async function POST(request: Request) {
  const auth = await authorize(request, "editor");
  if ("error" in auth) return auth.error;

  if (Number(request.headers.get("content-length") ?? 0) > 200_000) {
    return NextResponse.json({ error: "That form is too large." }, { status: 413 });
  }

  let body: { source?: unknown; templateId?: unknown; draft?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
        if (body.source === "template") {
      const template = typeof body.templateId === "string" ? getTemplate(body.templateId) : undefined;
      if (!template) return NextResponse.json({ error: "That template doesn't exist." }, { status: 400 });

      // Template designs are for Builder and above. Free gets the questions with the standard look.
      const profile = await getUserProfile(auth.workspaceId);
      const designed = capabilitiesFor(profile?.plan ?? "free").branding;

      const id = await createForm(auth.workspaceId, {
        title: template.title,
        description: template.subtitle,
        purpose: USE_CASES.find((u) => u.category === template.category)?.label ?? "General",
        submitText: template.ctaLabel,
        fields: fieldsFromTemplate(template.fields),
        ...(designed
          ? { designId: designIdForTemplate(template), kicker: template.kicker, tagline: template.tagline ?? "" }
          : {}),
      });
      return NextResponse.json({ id, designApplied: designed });
    }

    if (body.source === "blank") {
      const id = await createForm(auth.workspaceId, {
        fields: [
          { ...newField("text"), label: "Full name", required: true },
          { ...newField("email"), label: "Email address", required: true },
        ],
      });
      return NextResponse.json({ id });
    }

    if (body.source === "draft") {
      if (!body.draft || typeof body.draft !== "object" || Array.isArray(body.draft)) {
        return NextResponse.json({ error: "Invalid request." }, { status: 400 });
      }
      const profile = await getUserProfile(auth.workspaceId);
      const clean = sanitizeFormInput(body.draft, capabilitiesFor(profile?.plan ?? "free"));
      if (clean.fields.length === 0) {
        return NextResponse.json({ error: "That form has no questions yet." }, { status: 400 });
      }
      const id = await createForm(auth.workspaceId, {
        title: clean.title,
        description: clean.description,
        fields: clean.fields,
      });
      return NextResponse.json({ id });
    }

    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  } catch (err) {
    if (err instanceof FormLimitError) return NextResponse.json({ error: err.message }, { status: 403 });
    console.error("[forms] couldn't create:", err);
    return NextResponse.json({ error: "Couldn't create the form. Please try again." }, { status: 500 });
  }
}