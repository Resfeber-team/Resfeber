import "server-only";
import { GET as weatherRoute, type DailyWeather, type WeatherResponse } from "@/app/api/weather/route";
import { CATEGORY_META, formatMoney } from "@/lib/constants";
import { tripDays } from "@/lib/date";
import { SCHEDULE_META, isMeal as isMealType } from "@/lib/schedule";
import type { createClient } from "@/lib/supabase/server";
import type { Checklist, Expense, Flight, Marker, MarkerPhoto, ScheduleItem, Trip } from "@/types/db";

type Supabase = ReturnType<typeof createClient>;

export type TripData = {
  trip: Trip;
  markers: Marker[];
  schedule: ScheduleItem[];
  flights: Flight[];
  expenses: Expense[];
  budget?: { amount:number; currency:string } | null;
  contributions?: { payer_name:string; amount:number; currency:string; paid_at:string }[];
  checklists: Checklist[];
  photos: Pick<MarkerPhoto, "marker_id" | "caption" | "taken_at" | "created_at">[];
};

type Part = "markers" | "schedule" | "flights" | "expenses" | "checklists" | "photos";

/** RLS가 걸린 사용자 세션으로 여행 데이터를 병렬 조회한다 (필요한 것만) */
export async function loadTripData(supabase: Supabase, tripId: string, parts: Part[]): Promise<TripData | null> {
  const want = new Set(parts);
  const empty = Promise.resolve({ data: [] as never[], error: null });
  const [trip, markers, schedule, flights, expenses, checklists, photos, budget, contributions] = await Promise.all([
    supabase.from("trips").select("*").eq("id", tripId).maybeSingle(),
    want.has("markers") ? supabase.from("markers").select("*").eq("trip_id", tripId).order("order_index").order("created_at") : empty,
    want.has("schedule") ? supabase.from("schedule_items").select("*").eq("trip_id", tripId).order("date").order("order_index") : empty,
    want.has("flights") ? supabase.from("flights").select("*").eq("trip_id", tripId).order("departure_time") : empty,
    want.has("expenses") ? supabase.from("expenses").select("*").eq("trip_id", tripId) : empty,
    want.has("checklists") ? supabase.from("checklists").select("*, checklist_items(*)").eq("trip_id", tripId) : empty,
    want.has("photos")
      ? supabase.from("marker_photos").select("marker_id, caption, taken_at, created_at").eq("trip_id", tripId).order("created_at").limit(300)
      : empty,
    want.has("expenses") ? supabase.from("trip_budgets").select("amount,currency").eq("trip_id",tripId).maybeSingle() : Promise.resolve({data:null,error:null}),
    want.has("expenses") ? supabase.from("budget_contributions").select("payer_name,amount,currency,paid_at").eq("trip_id",tripId).order("paid_at",{ascending:false}).limit(100) : empty,
  ]);
  if ([trip, markers, schedule, flights, expenses, checklists, photos, budget, contributions].some((r) => r.error)) throw new Error("여행 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
  if (!trip.data) return null;
  return {
    trip: trip.data as Trip,
    budget: budget.data as TripData["budget"],
    contributions: (contributions.data ?? []) as TripData["contributions"],
    markers: (markers.data ?? []) as Marker[],
    schedule: (schedule.data ?? []) as ScheduleItem[],
    flights: (flights.data ?? []) as Flight[],
    expenses: (expenses.data ?? []) as Expense[],
    checklists: (checklists.data ?? []) as Checklist[],
    photos: (photos.data ?? []) as TripData["photos"],
  };
}

/** 여행지 일별 예보 (최대 5일). 실패하면 빈 배열 */
export async function loadForecast(trip: Trip): Promise<DailyWeather[]> {
  if (trip.dest_lat == null || trip.dest_lng == null) return [];
  try {
    const res = await weatherRoute(new Request(`http://local/api/weather?lat=${trip.dest_lat}&lng=${trip.dest_lng}`));
    if (!res.ok) return [];
    const body = (await res.json()) as WeatherResponse;
    return body.daily ?? [];
  } catch {
    return [];
  }
}

/** 마커를 짧은 참조 코드(P1, P2 …)로 부른다. 긴 UUID 대신 모델이 다루기 쉽다 */
export function markerRefs(markers: Marker[]) {
  const toRef = new Map<string, string>();
  const toMarker = new Map<string, Marker>();
  markers.forEach((m, i) => {
    const ref = `P${i + 1}`;
    toRef.set(m.id, ref);
    toMarker.set(ref, m);
  });
  return {
    ref: (id: string | null | undefined) => (id ? (toRef.get(id) ?? null) : null),
    marker: (ref: string | null | undefined) => (ref ? (toMarker.get(ref) ?? null) : null),
  };
}

export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null);

export function dayLabel(trip: Trip, date: string) {
  const i = tripDays(trip.start_date, trip.end_date).indexOf(date);
  return i >= 0 ? `Day ${i + 1}` : "여행 기간 밖";
}

export function weatherLine(w: DailyWeather) {
  return `${w.date}: ${w.description}, ${w.min}~${w.max}°C, 강수확률 ${w.pop}%${w.rain ? `, 강수량 ${w.rain}mm` : ""}`;
}

export function placeLine(m: Marker, ref: string | null) {
  const parts = [`${ref ?? "-"} ${m.name}`, CATEGORY_META[m.category]?.label ?? m.category];
  if (m.date_tag) parts.push(`가기로 한 날 ${m.date_tag}`);
  parts.push(`좌표 ${m.lat.toFixed(4)},${m.lng.toFixed(4)}`);
  if (m.memo) parts.push(`메모: ${m.memo.slice(0, 60)}`);
  return parts.join(" | ");
}

export function scheduleLine(i: ScheduleItem, markerName: string | null, ref: string | null, flight?: Flight) {
  const time = hhmm(i.time) ?? "시간 미정";
  const label = SCHEDULE_META[i.type]?.label ?? i.type;
  if (i.type === "flight" && flight) return `${time} 항공편 ${flight.flight_number} ${flight.departure_airport}→${flight.arrival_airport}`;
  const what = markerName ?? i.title;
  if (!what && isMealType(i.type)) return `${time} ${label} (식당 미정)`;
  return `${time} ${label}: ${what ?? "제목 없음"}${ref ? ` (${ref})` : ""}`;
}

/** 경비 합계 요약 (통화별 + 원화 환산이 있는 것만 합산) */
export function expenseSummary(expenses: Expense[]) {
  if (expenses.length === 0) return "아직 기록한 경비가 없어요.";
  const byCurrency = new Map<string, number>();
  const byCategory = new Map<string, number>();
  let krw = 0;
  let krwKnown = 0;
  expenses.forEach((e) => {
    byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + Number(e.amount));
    const won = e.currency === "KRW" ? Number(e.amount) : e.amount_krw != null ? Number(e.amount_krw) : null;
    if (won != null) {
      krw += won;
      krwKnown++;
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + won);
    }
  });
  const CAT: Record<string, string> = {
    food: "식비",
    transport: "교통",
    ticket: "입장권",
    shopping: "쇼핑",
    other: "기타",
  };
  const lines = [
    `경비 ${expenses.length}건, 통화별 합계: ${Array.from(byCurrency.entries())
      .map(([c, v]) => formatMoney(v, c))
      .join(", ")}`,
  ];
  if (krwKnown) {
    lines.push(`원화 환산 합계 약 ${formatMoney(Math.round(krw), "KRW")}${krwKnown < expenses.length ? ` (환산 정보가 있는 ${krwKnown}건 기준)` : ""}`);
    lines.push(
      `분류별(원화): ${Array.from(byCategory.entries())
        .map(([c, v]) => `${CAT[c] ?? c} ${formatMoney(Math.round(v), "KRW")}`)
        .join(", ")}`,
    );
  }

  return lines.join("\n");
}

/** 비서 대화용 압축 여행 문맥 */
export function tripContext(data: TripData, forecast: DailyWeather[], today: string) {
  const { trip, markers, schedule, flights, checklists } = data;
  const refs = markerRefs(markers);
  const markerById = new Map(markers.map((m) => [m.id, m]));
  const flightById = new Map(flights.map((f) => [f.id, f]));
  const days = tripDays(trip.start_date, trip.end_date);
  const scheduled = new Set(schedule.map((s) => s.marker_id).filter(Boolean));

  const lines: string[] = [];
  lines.push(`# 여행`);
  lines.push(`이름: ${trip.name}`);
  lines.push(`여행지: ${trip.destination ?? "미정"}${trip.dest_lat != null ? ` (좌표 ${trip.dest_lat.toFixed(3)},${trip.dest_lng?.toFixed(3)})` : ""}`);
  lines.push(`기간: ${trip.start_date} ~ ${trip.end_date} (${days.length}일), 현지 통화 ${trip.currency}`);
  lines.push(`오늘: ${today} (${dayLabel(trip, today)})`);

  if (flights.length) {
    lines.push(`\n# 항공편`);
    flights.forEach((f) =>
      lines.push(`${f.flight_number} ${f.departure_airport}→${f.arrival_airport}, 출발 ${f.departure_time.slice(0, 16)}, 도착 ${f.arrival_time.slice(0, 16)}`),
    );
  }

  lines.push(`\n# 날짜별 일정`);
  days.forEach((d) => {
    const items = schedule.filter((s) => s.date === d);
    const filled = items.filter((s) => !isMealType(s.type) || s.marker_id || s.title);
    lines.push(`## ${d} (${dayLabel(trip, d)})`);
    if (filled.length === 0) {
      lines.push("- 아직 비어 있어요");
      return;
    }
    items.forEach((s) => {
      const m = s.marker_id ? markerById.get(s.marker_id) : undefined;
      lines.push(`- ${scheduleLine(s, m?.name ?? null, refs.ref(s.marker_id), s.flight_id ? flightById.get(s.flight_id) : undefined)}`);
    });
  });

  lines.push(`\n# 저장한 장소 (참조 코드 | 이름 | 분류 | …)`);
  if (markers.length === 0) lines.push("- 저장한 장소가 없어요");
  markers.slice(0, 120).forEach((m) => lines.push(`- ${placeLine(m, refs.ref(m.id))}${scheduled.has(m.id) ? "" : " | 아직 일정에 없음"}`));

  lines.push(`\n# 날씨 예보`);
  if (forecast.length === 0) lines.push("- 예보 정보가 없어요 (예보는 최대 5일 뒤까지만 있어요)");
  forecast.forEach((w) => lines.push(`- ${weatherLine(w)}`));

  lines.push(`\n# 경비`);
  lines.push(expenseSummary(data.expenses));
  lines.push(data.budget ? `공동 예산 목표: ${formatMoney(Number(data.budget.amount),data.budget.currency)}` : "공동 예산 목표 미등록");
  lines.push("공동 예산 납입 내역 (지출과 별도, 최근 100건): " + (data.contributions ?? []).map(c=>`${c.payer_name}: ${formatMoney(Number(c.amount),c.currency)} (${c.paid_at})`).join(", "));

  if (checklists.length) {
    lines.push(`\n# 체크리스트`);
    checklists.forEach((c) => {
      const items = c.checklist_items ?? [];
      lines.push(`- ${c.title}${c.user_id ? " (개인)" : ""}: ${items.length}개 중 ${items.filter((i) => !i.checked).length}개 남음`);
    });
  }
  return lines.join("\n");
}
