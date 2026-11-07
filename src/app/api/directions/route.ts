import { NextResponse } from "next/server";
import { computeAuto, computeDirections, type DirectionsMode, type DirectionsRoute } from "@/lib/server/directions";
import { createClient } from "@/lib/supabase/server";

type Point = { lat: number; lng: number };
type Body = {
  /** 단일 구간 */
  from?: Point;
  to?: Point;
  mode?: DirectionsMode | "AUTO";
  departureTime?: string;
  /** 여러 지점을 순서대로 잇는 경로 (루트 재생용) */
  points?: Point[];
};

const valid = (p?: Point): p is Point => Boolean(p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);

export type DirectionsResponse = { route: DirectionsRoute | null } | { legs: (DirectionsRoute | null)[] };

export async function POST(request: Request) {
  const supabase = createClient();
  // 외부 유료 API를 호출하므로 활성 세션인지까지 확인
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return NextResponse.json({ error: "경로 API가 설정되지 않았어요." }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as Body;

  if (Array.isArray(body.points)) {
    const points = body.points.filter(valid).slice(0, 25);
    if (points.length < 2) return NextResponse.json({ legs: [] });
    const legs = await Promise.all(points.slice(1).map((to, i) => computeAuto(points[i], to, key).catch(() => null)));
    return NextResponse.json({ legs });
  }

  if (!valid(body.from) || !valid(body.to)) return NextResponse.json({ error: "출발지와 도착지가 필요해요." }, { status: 400 });
  const mode = body.mode ?? "AUTO";
  const route =
    mode === "AUTO"
      ? await computeAuto(body.from, body.to, key, body.departureTime)
      : await computeDirections(body.from, body.to, mode, key, body.departureTime);
  return NextResponse.json({ route });
}
