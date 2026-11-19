import { NextResponse } from "next/server";
import { computeAuto, computeDirections, takeBudget, UpstreamError, TransitousError, type DirectionsMode, type DirectionsRoute } from "@/lib/server/directions";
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

  const tooMany = () => NextResponse.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 429 });

  if (Array.isArray(body.points)) {
    const points = body.points.filter(valid).slice(0, 25);
    if (points.length < 2) return NextResponse.json({ legs: [] });
    if (!takeBudget(user.id, points.length - 1)) return tooMany();
    // 동시 외부 호출을 4개로 제한
    const legs: (DirectionsRoute | null)[] = new Array(points.length - 1).fill(null);
    let next = 0;
    try {
    await Promise.all(
      Array.from({ length: Math.min(4, legs.length) }, async () => {
        while (next < legs.length) {
          const i = next++;
          legs[i] = await computeAuto(points[i], points[i + 1], key).catch((error) => { if (error instanceof TransitousError) throw error; return null; });
        }
      })
    );
    } catch (error) {
      if (error instanceof TransitousError) return NextResponse.json({ error: "경로 서비스에 일시적인 문제가 있어요." }, { status: 502 });
      throw error;
    }
    return NextResponse.json({ legs });
  }

  if (!valid(body.from) || !valid(body.to)) return NextResponse.json({ error: "출발지와 도착지가 필요해요." }, { status: 400 });
  if (!takeBudget(user.id, 1)) return tooMany();
  const mode = body.mode ?? "AUTO";
  if(!["AUTO","WALK","TRANSIT","DRIVE"].includes(mode))return NextResponse.json({error:"잘못된 이동 수단이에요."},{status:400});
  if(body.departureTime && (typeof body.departureTime!=="string" || !Number.isFinite(Date.parse(body.departureTime))))return NextResponse.json({error:"출발 시간을 확인해 주세요."},{status:400});
  try {
    const route =
      mode === "AUTO"
        ? await computeAuto(body.from, body.to, key, body.departureTime)
        : await computeDirections(body.from, body.to, mode, key, body.departureTime);
    return NextResponse.json({ route });
  } catch (e) {
    if (e instanceof UpstreamError) return NextResponse.json({ error: "경로 서비스에 일시적인 문제가 있어요." }, { status: 502 });
    throw e;
  }
}
