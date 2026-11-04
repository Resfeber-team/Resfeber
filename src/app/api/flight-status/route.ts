import { NextResponse } from "next/server";

type AviationFlight = {
  flight_date: string;
  flight_status: string;
  departure: { iata: string; terminal: string | null; gate: string | null; delay: number | null; scheduled: string; estimated: string | null; actual: string | null };
  arrival: { iata: string; terminal: string | null; gate: string | null; baggage: string | null; delay: number | null; scheduled: string; estimated: string | null; actual: string | null };
  airline: { name: string };
};

export type FlightStatus = {
  status: string;
  departure: { terminal: string | null; gate: string | null; delay: number | null; estimated: string | null; actual: string | null };
  arrival: { terminal: string | null; gate: string | null; baggage: string | null; delay: number | null; estimated: string | null; actual: string | null };
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const flight = searchParams.get("flight")?.replace(/\s+/g, "").toUpperCase();
  const date = searchParams.get("date");
  const key = process.env.AVIATIONSTACK_API_KEY;
  if (!flight || !/^[A-Z0-9]{2,3}\d{1,5}$/.test(flight)) return NextResponse.json({ error: "편명이 올바르지 않아요." }, { status: 400 });
  if (!key) return NextResponse.json({ error: "항공편 조회 API가 설정되지 않았어요." }, { status: 503 });

  try {
    // 무료 플랜은 HTTP만 지원
    const res = await fetch(`http://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${flight}`, { next: { revalidate: 300 } });
    const data = (await res.json()) as { data?: AviationFlight[]; error?: { message: string } };
    if (!res.ok || data.error) return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
    const list = data.data ?? [];
    const match = (date && list.find((f) => f.flight_date === date)) || list[0];
    if (!match) return NextResponse.json({ status: null });

    const result: FlightStatus = {
      status: match.flight_status,
      departure: {
        terminal: match.departure.terminal,
        gate: match.departure.gate,
        delay: match.departure.delay,
        estimated: match.departure.estimated,
        actual: match.departure.actual,
      },
      arrival: {
        terminal: match.arrival.terminal,
        gate: match.arrival.gate,
        baggage: match.arrival.baggage,
        delay: match.arrival.delay,
        estimated: match.arrival.estimated,
        actual: match.arrival.actual,
      },
    };
    return NextResponse.json({ status: result, date: match.flight_date });
  } catch {
    return NextResponse.json({ error: "항공편 정보를 가져오지 못했어요." }, { status: 502 });
  }
}
