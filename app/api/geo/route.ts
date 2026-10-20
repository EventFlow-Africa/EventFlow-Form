import { NextResponse } from "next/server";
import { getCountries, getLgas, getStates } from "@/lib/geo";

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const type = p.get("type");
  const country = (p.get("country") ?? "").slice(0, 100);
  const state = (p.get("state") ?? "").slice(0, 100);

  let items: string[];
  if (type === "countries") items = getCountries();
  else if (type === "states" && country) items = getStates(country);
  else if (type === "lgas" && country && state) items = getLgas(country, state);
  else return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
}