import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin";
import { exportAuditCsv } from "@/lib/admin-data";
import { failure } from "@/lib/api-auth";

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request, "admin");
  if ("error" in auth) return auth.error;
  try {
    const p = new URL(request.url).searchParams;
    const csv = await exportAuditCsv({
      actor: p.get("actor") ?? "", action: p.get("action") ?? "", from: p.get("from") ?? "", to: p.get("to") ?? "",
    });
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="audit-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return failure(err, "Couldn't export the audit log. Please try again.");
  }
}