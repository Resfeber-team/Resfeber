import { NextResponse } from "next/server";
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

/** 시간대의 UTC 오프셋(ms) */
function tzOffset(utcMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - utcMs;
}

/**
 * AviationStack 은 공항 현지 시각을 +00:00 으로 표기해서 내려준다.
 * 공항 시간대를 이용해 실제 UTC ISO 로 바꾼다.
 */
function toUtc(value: string | null, timeZone: string | null) {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  if (!timeZone) return new Date(value).toISOString();
  try {
    let utc = wall - tzOffset(wall, timeZone);
    utc = wall - tzOffset(utc, timeZone);
    return new Date(utc).toISOString();
  } catch {
    return new Date(value).toISOString();
  }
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const flight = searchParams.get("flight")?.replace(/\s+/g, "").toUpperCase();
  const date = searchParams.get("date");
  const key = process.env.AVIATIONSTACK_API_KEY;
  if (!flight || !/^[A-Z0-9]{2,3}\d{1,5}[A-Z]?$/.test(flight)) return NextResponse.json({ error: "편명이 올바르지 않아요." }, { status: 400 });
  if (!key) return NextResponse.json({ error: "항공편 조회 API가 설정되지 않았어요." }, { status: 503 });

  try {
    // 무료 플랜은 HTTP만 지원, 월 100회 제한이라 5분 캐시
    const res = await fetch(`http://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${flight}`, { next: { revalidate: 300 } });
    const data = (await res.json()) as { data?: AviationFlight[]; error?: { message: string } };
    if (!res.ok || data.error) return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
    const list = data.data ?? [];
    const exact = date ? list.find((f) => f.flight_date === date) : undefined;
    const match = exact ?? list[0];
    if (!match) return NextResponse.json({ status: null });

    const result: FlightStatus = {
      status: match.flight_status,
      flight_date: match.flight_date,
      airline: match.airline?.name ?? null,
      departure: endpoint(match.departure),
      arrival: { ...endpoint(match.arrival), baggage: match.arrival.baggage },
    };
    // exact=false 면 다른 날짜의 같은 편 정보 (시간표 참고용)
    return NextResponse.json({ status: result, date: match.flight_date, exact: Boolean(exact) || !date });
  } catch {
    return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
  }
}
