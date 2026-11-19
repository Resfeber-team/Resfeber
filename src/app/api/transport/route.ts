import {mapConcurrent} from "@/lib/concurrency";
import {takeBudget, TransitousError} from "@/lib/server/directions";
import {currencyAt,FARE_MODEL_VERSION} from "@/lib/transport-fares";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computeLeg } from "@/lib/server/routes";
import { templateSummary } from "@/lib/server/summary";
import { comparePasses } from "@/lib/transport-passes";
import type { Marker, ScheduleItem, TransportLeg, TransportRoute, TravelMode } from "@/types/db";

export const maxDuration = 30;

type Body = { tripId: string; date: string; mode?:TravelMode; force?:boolean };

const CURRENCY_UTC_OFFSET: Record<string, number> = { JPY: 540, KRW: 540, TWD: 480, CNY: 480, HKD: 480, SGD: 480, THB: 420, VND: 420, EUR: 60, GBP: 0 };

/** 현지 시각(date + time)을 UTC Date로 변환. 과거 시각이면 대중교통 조회를 위해 내일 같은 시각으로 대체 */
function departureFor(date: string, time: string | null, offsetMinutes: number) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time ?? "10:00").split(":").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d, hh, mm) - offsetMinutes * 60000);
  const now = Date.now();
  if (target.getTime() >= now) return target;
  const local = new Date(now + offsetMinutes * 60000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1, hh, mm) - offsetMinutes * 60000);
}

export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) return NextResponse.json({ error: "GOOGLE_MAPS_SERVER_KEY가 설정되지 않았어요." }, { status: 503 });

  const body=await request.json().catch(()=>null);
  if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({error:"잘못된 요청이에요."},{status:400});
  const {tripId,date,mode="transit",force=false}=body as Body;
  if(typeof force!=="boolean")return NextResponse.json({error:"잘못된 요청이에요."},{status:400});
  if (typeof tripId!=="string" || !/^[0-9a-f-]{36}$/i.test(tripId) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });

  if(!["walk","transit","taxi"].includes(mode))return NextResponse.json({error:"잘못된 이동 수단이에요."},{status:400});
  const supabase = createClient();
  // 외부 유료 API를 호출하므로 철회된 세션까지 걸러내는 getUser로 확인
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const { data: trip } = await supabase.from("trips").select("id, currency, destination, dest_lat, dest_lng").eq("id", tripId).maybeSingle();
  if (!trip) return NextResponse.json({ error: "여행방을 찾을 수 없어요." }, { status: 404 });

  const [{ data: items }, { data: markers }, {data:cached}] = await Promise.all([
    supabase.from("schedule_items").select("*").eq("trip_id", tripId).eq("date", date).order("order_index"),
    supabase.from("markers").select("*").eq("trip_id", tripId),
    supabase.from("transport_summaries").select("*").eq("trip_id",tripId).eq("date",date).maybeSingle(),
  ]);
  const markerMap = new Map(((markers ?? []) as Marker[]).map((m) => [m.id, m]));

  let stops = ((items ?? []) as ScheduleItem[])
    .filter((i) => i.marker_id && markerMap.has(i.marker_id))
    .map((i) => ({ marker: markerMap.get(i.marker_id!)!, time: i.time?.slice(0, 5) ?? null }));
  if (stops.length < 2) {
    stops = ((markers ?? []) as Marker[]).filter((m) => m.date_tag === date).map((m) => ({ marker: m, time: null }));
  }
  // 같은 장소 연속 방문 제거
  stops = stops.filter((s, i) => i === 0 || s.marker.id !== stops[i - 1].marker.id);

  const offset = CURRENCY_UTC_OFFSET[trip.currency] ?? Math.round((trip.dest_lng ?? 135) / 15) * 60;
  if(stops.length<2)return NextResponse.json({error:"장소를 2곳 이상 연결해 주세요."},{status:400});
  if(stops.length>25)return NextResponse.json({error:"하루에 최대 25개 장소까지 계산할 수 있어요."},{status:400});
  const currency=currencyAt({lat:trip.dest_lat??stops[0].marker.lat,lng:trip.dest_lng??stops[0].marker.lng},trip.currency);
  const signature=JSON.stringify([FARE_MODEL_VERSION,mode,currency,stops.map(s=>[s.marker.id,s.marker.name,s.marker.lat,s.marker.lng,s.time])]);
  const previous=cached?.route_json as TransportRoute|null;
  // Repeated automatic refreshes must not create a new version of an unchanged calculation.
  if(!force&&cached&&previous?.signature===signature&&previous.preferredMode===mode&&(previous.pricingVersion??0)>=3&&Date.now()-new Date(cached.created_at).getTime()<15*60_000)return NextResponse.json({summary:cached});
  if(!takeBudget(user.id,(stops.length-1)*3))return NextResponse.json({error:"잠시 후 다시 시도해 주세요."},{status:429});
  let legs: TransportLeg[];
  try {
  legs=await mapConcurrent(stops.slice(0,-1),3,(a,i)=>computeLeg(
    {name:a.marker.name,lat:a.marker.lat,lng:a.marker.lng},
    {name:stops[i+1].marker.name,lat:stops[i+1].marker.lat,lng:stops[i+1].marker.lng},
    departureFor(date,a.time,offset),currency,key,mode));
  } catch (error) {
    if (error instanceof TransitousError) return NextResponse.json({ error: "경로 서비스에 일시적인 문제가 있어요." }, { status: 502 });
    throw error;
  }
  const unknownFares=legs.some(l=>l.fare?.amount==null||l.fare?.currency!==currency);
  const total = legs.reduce((s, l) => s + (l.cost??0), 0);
  const transitTotal = legs.filter((l) => l.mode === "transit").reduce((s, l) => s + (l.cost??0), 0);
  const point = trip.dest_lat != null && trip.dest_lng != null ? { lat: trip.dest_lat, lng: trip.dest_lng } : stops[0] ? { lat: stops[0].marker.lat, lng: stops[0].marker.lng } : null;
  const transitLegs=legs.filter(l=>l.mode==="transit");
  const passEligible=transitLegs.length>0&&transitLegs.every(l=>l.routeAvailable&&l.steps?.some(s=>s.mode==="TRANSIT")&&l.steps.filter(s=>s.mode==="TRANSIT").every(s=>s.fare.sourceURL?.includes("tokyometro.jp")));
  const passes = unknownFares||!passEligible?[]:comparePasses(trip.destination, point, transitTotal, currency);
  const fallback = templateSummary(legs, total, currency, passes);
  const summary = unknownFares ? "일부 구간의 요금을 확인하지 못했어요. 구간별 요금을 확인해 주세요." : fallback;

  const route: TransportRoute = { pricingVersion:3,fareModel:FARE_MODEL_VERSION,signature,preferredMode:mode,unknownFares, legs, totalDurationMin: legs.reduce((s, l) => s + l.durationMin, 0), summary, passes };

  const { data: saved, error } = await supabase
    .from("transport_summaries")
    .upsert({ trip_id: tripId, date, route_json: route, total_cost: unknownFares?null:Math.round(total), currency, created_at: new Date().toISOString() }, { onConflict: "trip_id,date" })
    .select()
    .single();
  if (error) return NextResponse.json({ error: "결과를 저장하지 못했어요." }, { status: 500 });

  return NextResponse.json({ summary: saved });
}
