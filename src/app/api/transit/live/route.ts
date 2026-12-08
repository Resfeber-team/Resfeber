import { NextResponse } from "next/server";
import { getServerLanguage, translateServer } from "@/lib/i18n/server";
import { inJapan, isOdptConfigured, liveBus, liveRail, liveRailNearby, type LiveBus, type LiveRail } from "@/lib/server/odpt";
import { createClient } from "@/lib/supabase/server";
import { koreanizeDeep } from "@/lib/server/koreanize";

export type LiveTransitResponse =
  | { configured: false }
  | { configured: true; available: false; reason: "outside" | "not_found" | "error" }
  | { configured: true; available: true; data: LiveRail | LiveBus }
  | { configured: true; available: true; nearby: { rail: LiveRail[]; bus: LiveBus | null } };

/** 사용자별 호출 예산 (인스턴스 단위, 10분 120회 — 30초 자동 갱신 화면 몇 개를 띄워도 충분) */
const budgets = new Map<string, { start: number; used: number }>();
function takeBudget(userId: string) {
  const now = Date.now();
  const b = budgets.get(userId);
  if (!b || now - b.start > 10 * 60e3) {
    budgets.set(userId, { start: now, used: 1 });
    return true;
  }
  if (b.used >= 120) return false;
  b.used += 1;
  return true;
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const error = (message: string, status: number) => json({ error: translateServer(message) }, status);

export async function GET(request: Request) {
  // 외부 API 키를 쓰므로 철회된 세션까지 걸러내는 getUser로 확인
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("로그인이 필요해요.", 401);

  const { searchParams } = new URL(request.url);
  const latRaw = searchParams.get("lat")?.trim();
  const lngRaw = searchParams.get("lng")?.trim();
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  const mode = searchParams.get("mode") ?? "rail";
  const line = searchParams.get("line");
  const nearby = searchParams.get("nearby");
  if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return error("위치를 확인해 주세요.", 400);
  if (!["rail", "bus"].includes(mode) || (line?.length ?? 0) > 60 || (nearby !== null && !["0", "1"].includes(nearby))) return error("요청을 확인해 주세요.", 400);

  if (!isOdptConfigured()) return json({ configured: false } satisfies LiveTransitResponse);
  if (!inJapan(lat, lng)) return json({ configured: true, available: false, reason: "outside" } satisfies LiveTransitResponse);
  if (!takeBudget(user.id)) return error("잠시 후 다시 시도해 주세요.", 429);

  const lang = getServerLanguage();
  try {
    if (nearby === "1") {
      const [railResult, busResult] = await Promise.allSettled([liveRailNearby(lat, lng, lang), liveBus(lat, lng, lang)]);
      const rail = railResult.status === "fulfilled" ? railResult.value : [];
      const bus = busResult.status === "fulfilled" ? busResult.value : null;
      // 둘 다 실패면 '역 없음'이 아니라 오류
      if (railResult.status === "rejected" && busResult.status === "rejected") throw new Error("upstream");
      if (rail.length === 0 && !bus) return json({ configured: true, available: false, reason: "not_found" } satisfies LiveTransitResponse);
      const localized = lang === "ko" ? await koreanizeDeep({ rail, bus }) : { rail, bus };
      return json({ configured: true, available: true, nearby: localized } satisfies LiveTransitResponse);
    }
    const result = mode === "bus" ? await liveBus(lat, lng, lang) : await liveRail(lat, lng, line, lang);
    if (!result) return json({ configured: true, available: false, reason: "not_found" } satisfies LiveTransitResponse);
    return json({ configured: true, available: true, data: lang === "ko" ? await koreanizeDeep(result) : result } satisfies LiveTransitResponse);
  } catch {
    return json({ configured: true, available: false, reason: "error" } satisfies LiveTransitResponse);
  }
}
