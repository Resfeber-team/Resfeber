import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim();
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!q) return NextResponse.json({ error: "q is required" }, { status: 400 });
  if (!key) return NextResponse.json({ result: null, reason: "not_configured" });

  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&language=ko&key=${key}`;
  const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 } });
  const data = await res.json();
  const first = data.results?.[0];
  if (!first) return NextResponse.json({ result: null });

  return NextResponse.json({
    result: {
      address: first.formatted_address as string,
      lat: first.geometry.location.lat as number,
      lng: first.geometry.location.lng as number,
      countryCode: (first.address_components as { short_name: string; types: string[] }[]).find((c) => c.types.includes("country"))?.short_name ?? null,
    },
  });
}
