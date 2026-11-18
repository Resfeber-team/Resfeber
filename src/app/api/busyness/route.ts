import { NextResponse } from "next/server";
import { translateServer } from "@/lib/i18n/server";
import { createForecast, englishPlace, isBestTimeConfigured, type BusyWeek } from "@/lib/server/besttime";
import { createClient } from "@/lib/supabase/server";

export type BusynessResponse =
  | { configured: false }
  | { configured: true; available: false }
  | { configured: true; available: true; week: BusyWeek; fetchedAt: string };

/** 예측은 평소 일주일 기준이라 3주 동안 재사용, 데이터 없는 장소는 7일 뒤 재시도 */
const FRESH_MS = 21 * 24 * 3600e3;
const FAILED_RETRY_MS = 7 * 24 * 3600e3;

/** 사용자별 새 예측 예산 (인스턴스 단위, 하루 30회) — 크레딧 보호 */
const budgets = new Map<string, { start: number; used: number }>();
function takeBudget(userId: string) {
  const now = Date.now();
  const b = budgets.get(userId);
  if (!b || now - b.start > 24 * 3600e3) {
    budgets.set(userId, { start: now, used: 1 });
    return true;
  }
  if (b.used >= 30) return false;
  b.used += 1;
  return true;
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const error = (message: string, status: number) => json({ error: translateServer(message) }, status);

export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("로그인이 필요해요.", 401);

  const { searchParams } = new URL(request.url);
  const placeId = searchParams.get("placeId")?.trim() ?? "";
  const name = searchParams.get("name")?.trim() ?? "";
  const address = searchParams.get("address")?.trim() ?? "";
  if (!placeId || placeId.length > 300 || !name || name.length > 200 || !address || address.length > 400) return error("요청을 확인해 주세요.", 400);

  if (!isBestTimeConfigured()) return json({ configured: false } satisfies BusynessResponse);

  const { data: cached } = await supabase.from("place_busyness").select("week, failed, fetched_at").eq("place_id", placeId).maybeSingle();
  if (cached) {
    const age = Date.now() - new Date(cached.fetched_at).getTime();
    if (!cached.failed && cached.week && age < FRESH_MS)
      return json({ configured: true, available: true, week: cached.week as BusyWeek, fetchedAt: cached.fetched_at } satisfies BusynessResponse);
    if (cached.failed && age < FAILED_RETRY_MS) return json({ configured: true, available: false } satisfies BusynessResponse);
  }

  if (!takeBudget(user.id)) return error("잠시 후 다시 시도해 주세요.", 429);

  try {
    const place = (await englishPlace(placeId)) ?? { name, address };
    const forecast = await createForecast(place.name, place.address);
    const fetchedAt = new Date().toISOString();
    await supabase.from("place_busyness").upsert({
      place_id: placeId,
      venue_id: forecast?.venueId ?? null,
      week: forecast?.week ?? null,
      failed: !forecast,
      fetched_at: fetchedAt,
    });
    if (!forecast) return json({ configured: true, available: false } satisfies BusynessResponse);
    return json({ configured: true, available: true, week: forecast.week, fetchedAt } satisfies BusynessResponse);
  } catch {
    // 이전 예측이 있으면 오래됐어도 보여 준다
    if (cached?.week) return json({ configured: true, available: true, week: cached.week as BusyWeek, fetchedAt: cached.fetched_at } satisfies BusynessResponse);
    return error("혼잡도를 불러오지 못했어요.", 502);
  }
}
