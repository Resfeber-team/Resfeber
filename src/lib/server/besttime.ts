import "server-only";

/**
 * BestTime(besttime.app) 혼잡도 예측
 * - BESTTIME_API_KEY_PRIVATE: 서버 전용 키 (새 예측 1회당 2크레딧)
 */
const ENDPOINT = "https://besttime.app/api/v1/forecasts";

/** 월(0)~일(6), 각 24칸 = 06시부터 다음날 05시까지 상대 혼잡도(0~100) */
export type BusyWeek = number[][];

export function isBestTimeConfigured() {
  return Boolean(process.env.BESTTIME_API_KEY_PRIVATE);
}

type ForecastResponse = {
  status?: string;
  message?: string;
  venue_info?: { venue_id?: string };
  analysis?: { day_info?: { day_int?: number }; day_raw?: number[] }[];
};

/** 새 예측을 만든다. 데이터가 없는 장소면 null */
export async function createForecast(name: string, address: string): Promise<{ venueId: string; week: BusyWeek } | null> {
  const key = process.env.BESTTIME_API_KEY_PRIVATE;
  if (!key) throw new Error("BestTime 키가 없어요.");
  const qs = new URLSearchParams({ api_key_private: key, venue_name: name, venue_address: address });
  const res = await fetch(`${ENDPOINT}?${qs.toString()}`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (res.status >= 500) throw new Error(`besttime ${res.status}`);
  const data = (await res.json().catch(() => ({}))) as ForecastResponse;
  if (data.status !== "OK" || !data.venue_info?.venue_id || !Array.isArray(data.analysis)) return null;
  const week: BusyWeek = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const day of data.analysis) {
    const i = day.day_info?.day_int;
    if (typeof i !== "number" || i < 0 || i > 6 || !Array.isArray(day.day_raw)) continue;
    week[i] = day.day_raw.slice(0, 24).map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0));
  }
  if (week.every((d) => d.every((v) => v === 0))) return null;
  return { venueId: data.venue_info.venue_id, week };
}

/** BestTime은 현지·영문 표기에서 장소를 더 잘 찾으므로 영어 이름·주소를 서버에서 다시 조회 */
export async function englishPlace(placeId: string): Promise<{ name: string; address: string } | null> {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key || !/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=en`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName,formattedAddress" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const p = (await res.json()) as { displayName?: { text?: string }; formattedAddress?: string };
    return p.displayName?.text && p.formattedAddress ? { name: p.displayName.text, address: p.formattedAddress } : null;
  } catch {
    return null;
  }
}
