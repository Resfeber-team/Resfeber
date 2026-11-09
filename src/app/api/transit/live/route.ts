import { NextResponse } from "next/server";
import { inJapan, isOdptConfigured, liveBus, liveRail, liveRailNearby, type LiveBus, type LiveRail } from "@/lib/server/odpt";
import { createClient } from "@/lib/supabase/server";

export type LiveTransitResponse =
  | { configured: false }
  | { configured: true; available: false; reason: "outside" | "not_found" | "error" }
  | { configured: true; available: true; data: LiveRail | LiveBus }
  | { configured: true; available: true; nearby: { rail: LiveRail[]; bus: LiveBus | null } };

export async function GET(request: Request) {
  const supabase = createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  if (!isOdptConfigured()) return NextResponse.json({ configured: false } satisfies LiveTransitResponse);

  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const mode = searchParams.get("mode") === "bus" ? "bus" : "rail";
  const line = searchParams.get("line")?.slice(0, 60) ?? null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ error: "위치가 필요해요." }, { status: 400 });
  if (!inJapan(lat, lng)) return NextResponse.json({ configured: true, available: false, reason: "outside" } satisfies LiveTransitResponse);

  try {
    if (searchParams.get("nearby") === "1") {
      const [rail, bus] = await Promise.all([liveRailNearby(lat, lng).catch(() => []), liveBus(lat, lng).catch(() => null)]);
      if (rail.length === 0 && !bus) return NextResponse.json({ configured: true, available: false, reason: "not_found" } satisfies LiveTransitResponse);
      return NextResponse.json({ configured: true, available: true, nearby: { rail, bus } } satisfies LiveTransitResponse, { headers: { "Cache-Control": "private, max-age=20" } });
    }
    const result = mode === "bus" ? await liveBus(lat, lng) : await liveRail(lat, lng, line);
    if (!result) return NextResponse.json({ configured: true, available: false, reason: "not_found" } satisfies LiveTransitResponse);
    return NextResponse.json({ configured: true, available: true, data: result } satisfies LiveTransitResponse, {
      headers: { "Cache-Control": "private, max-age=20" },
    });
  } catch {
    return NextResponse.json({ configured: true, available: false, reason: "error" } satisfies LiveTransitResponse, { headers: { "Cache-Control": "no-store" } });
  }
}
