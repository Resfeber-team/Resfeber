import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mergeGateHistory, parseFlightStatus, zonedWallToUtc } from "@/lib/flight";
import type { FlightStatus } from "@/types/db";

export type { FlightStatus };

type AviationEndpoint = {
  airport: string | null;
  timezone: string | null;
  iata: string;
  terminal: string | null;
  gate: string | null;
  delay: number | null;
  scheduled: string | null;
  estimated: string | null;
  actual: string | null;
};

type AviationFlight = {
  flight_date: string;
  flight_status: string;
  departure: AviationEndpoint;
  arrival: AviationEndpoint & { baggage: string | null };
  airline: { name: string | null; iata: string | null } | null;
};

const FLIGHT_RE = /^[A-Z0-9]{2,3}\d{1,5}[A-Z]?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * AviationStack 은 공항 현지 시각을 +00:00 으로 표기해서 내려준다.
 * 공항 시간대를 이용해 실제 UTC ISO 로 바꾼다.
 */
function toUtc(value: string | null, timeZone: string | null) {
  if (!value) return null;
  const d = timeZone ? zonedWallToUtc(value, timeZone) : null;
  const fallback = new Date(value);
  const out = d ?? (Number.isNaN(fallback.getTime()) ? null : fallback);
  return out ? out.toISOString() : null;
}

function endpoint(e: AviationEndpoint) {
  return {
    iata: e.iata ?? null,
    airport: e.airport ?? null,
    timezone: e.timezone ?? null,
    terminal: e.terminal,
    gate: e.gate,
    delay: e.delay,
    scheduled: toUtc(e.scheduled, e.timezone),
    estimated: toUtc(e.estimated, e.timezone),
    actual: toUtc(e.actual, e.timezone),
  };
}

/** 편명·날짜로 운항 정보 조회. exact=false 면 다른 날짜의 같은 편 (시간표 참고용) */
async function lookup(flight: string, date: string | null, key: string) {
  // 무료 플랜은 HTTP만 지원, 월 100회 제한이라 5분 캐시
  const res = await fetch(`http://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${flight}`, { next: { revalidate: 300 } });
  const data = (await res.json()) as { data?: AviationFlight[]; error?: { message: string } };
  if (!res.ok || data.error) throw new Error("upstream");
  const list = data.data ?? [];
  const exact = date ? list.find((f) => f.flight_date === date) : undefined;
  const match = exact ?? list[0];
  if (!match) return { status: null, exact: false };
  const raw: FlightStatus = {
    status: match.flight_status,
    flight_date: match.flight_date,
    airline: match.airline?.name ?? null,
    departure: endpoint(match.departure),
    arrival: { ...endpoint(match.arrival), baggage: match.arrival.baggage },
  };
  // 저장·표시 전에 형식 정규화
  return { status: parseFlightStatus(raw), exact: Boolean(exact) || !date };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fid = searchParams.get("fid");
  const date = searchParams.get("date");
  const key = process.env.AVIATIONSTACK_API_KEY;
  if (date && !DATE_RE.test(date)) return NextResponse.json({ error: "날짜가 올바르지 않아요." }, { status: 400 });

  // fid 모드: 서버가 항공편을 읽고, 조회 결과를 직접 저장한다 (클라이언트가 보낸 JSON 은 저장하지 않음)
  if (fid) {
    const supabase = createClient();
    const { data: claimData } = await supabase.auth.getClaims();
    if (!claimData?.claims?.sub) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
    const { data: row } = await supabase.from("flights").select("id, flight_number, departure_time, status_json").eq("id", fid).maybeSingle();
    if (!row) return NextResponse.json({ error: "항공편을 찾을 수 없어요." }, { status: 404 });
    const flight = String(row.flight_number).replace(/\s+/g, "").toUpperCase();
    if (!FLIGHT_RE.test(flight)) return NextResponse.json({ error: "편명이 올바르지 않아요." }, { status: 400 });
    if (!key) return NextResponse.json({ error: "항공편 조회 API가 설정되지 않았어요." }, { status: 503 });
    // 클라이언트가 보낸 현지 날짜가 출발 시각과 하루 이상 다르면 무시
    const depMs = new Date(row.departure_time).getTime();
    const safeDate = date && Math.abs(new Date(`${date}T12:00:00Z`).getTime() - depMs) <= 36 * 3600 * 1000 ? date : row.departure_time.slice(0, 10);

    try {
      const { status, exact } = await lookup(flight, safeDate, key);
      // 다른 날짜의 같은 편 정보는 게이트가 다르므로 저장하지 않는다
      const next = status && exact ? mergeGateHistory(row.status_json, status) : null;
      const { data: saved, error } = await supabase.rpc("save_flight_status", {
        fid: row.id,
        s: next,
        expected_flight: row.flight_number,
        expected_departure: row.departure_time,
      });
      if (error) return NextResponse.json({ error: "운항 상태를 저장하지 못했어요." }, { status: 500 });
      return NextResponse.json({
        saved: saved === true,
        flight_number: row.flight_number,
        departure_time: row.departure_time,
        status_json: next ?? parseFlightStatus(row.status_json),
        status_checked_at: new Date().toISOString(),
        found: Boolean(next),
      });
    } catch {
      return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
    }
  }

  // 조회 전용 모드 (탑승권 스캔 후 시간표 채우기)
  const flight = searchParams.get("flight")?.replace(/\s+/g, "").toUpperCase();
  if (!flight || !FLIGHT_RE.test(flight)) return NextResponse.json({ error: "편명이 올바르지 않아요." }, { status: 400 });
  if (!key) return NextResponse.json({ error: "항공편 조회 API가 설정되지 않았어요." }, { status: 503 });
  try {
    const { status, exact } = await lookup(flight, date, key);
    return NextResponse.json({ status, date: status?.flight_date ?? null, exact });
  } catch {
    return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
  }
}
