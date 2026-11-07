import { NextResponse } from "next/server";

type Cond = { id: number; icon: string; description: string };
type ForecastEntry = {
  dt: number;
  main: { temp: number; feels_like: number; temp_min: number; temp_max: number; humidity: number };
  weather: Cond[];
  wind?: { speed: number };
  pop?: number;
  rain?: { "3h"?: number };
  snow?: { "3h"?: number };
  sys?: { pod?: "d" | "n" };
};
type CurrentRaw = {
  dt: number;
  main: { temp: number; feels_like: number; humidity: number };
  weather: Cond[];
  wind?: { speed: number };
  sys?: { sunrise?: number; sunset?: number };
  timezone?: number;
};

export type HourlyWeather = {
  /** 현지 시각 "YYYY-MM-DDTHH:mm" */
  time: string;
  date: string;
  hour: number;
  /** 30·45분 시차 지역을 위한 분 */
  minute: number;
  temp: number;
  feels: number;
  id: number;
  icon: string;
  description: string;
  /** 강수 확률 (%) */
  pop: number;
  /** 3시간 강수량 (mm) */
  rain: number;
  night: boolean;
};

export type DailyWeather = {
  date: string;
  min: number;
  max: number;
  icon: string;
  description: string;
  pop: number;
  precip: boolean;
  /** 대표 날씨 코드 */
  id: number;
  /** 하루 강수량 합계 (mm) */
  rain: number;
};

export type CurrentWeather = {
  temp: number;
  icon: string;
  description: string;
  id: number;
  feels_like: number;
  humidity: number;
  /** m/s */
  wind: number;
  /** 현지 시각 "YYYY-MM-DDTHH:mm" */
  time: string;
  sunrise: string | null;
  sunset: string | null;
  night: boolean;
};

export type WeatherResponse = {
  configured: boolean;
  current: CurrentWeather | null;
  daily: DailyWeather[];
  hourly?: HourlyWeather[];
  /** UTC 대비 현지 시차 (초) */
  timezoneOffset?: number;
  /** 현재 날씨·예보 중 하나만 받아온 경우 */
  partial?: boolean;
};

const NO_STORE = { "Cache-Control": "no-store" };

/** 실패 응답이 데이터 캐시에 남지 않도록, 실패하면 캐시 없이 한 번 더 시도 */
async function fetchOWM<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (res.ok) return (await res.json()) as T;
  } catch {
    // 아래에서 재시도
  }
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

const localISO = (unix: number, offset: number) => new Date((unix + offset) * 1000).toISOString().slice(0, 16);

/** 비·눈 등 강수가 있는 날씨 코드 */
const isWet = (id: number) => id < 700;

function dominant(entries: HourlyWeather[]) {
  // 낮 시간대 위주로, 의미 있는 강수가 있으면 강수 코드를 우선
  const day = entries.filter((e) => e.hour >= 6 && e.hour <= 21);
  const pool = day.length ? day : entries;
  const wet = pool.filter((e) => isWet(e.id) && e.pop >= 40);
  const candidates = wet.length ? wet : pool;
  const count = new Map<number, number>();
  candidates.forEach((e) => count.set(e.id, (count.get(e.id) ?? 0) + 1));
  const id = Array.from(count.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return candidates.find((e) => e.id === id)!;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const key = process.env.OPENWEATHERMAP_API_KEY;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  if (!key) return NextResponse.json({ configured: false, current: null, daily: [], hourly: [] } satisfies WeatherResponse);

  const qs = `lat=${lat}&lon=${lng}&units=metric&lang=kr&appid=${key}`;
  try {
    const [cur, fc] = await Promise.all([
      fetchOWM<CurrentRaw>(`https://api.openweathermap.org/data/2.5/weather?${qs}`),
      fetchOWM<{ list: ForecastEntry[]; city: { timezone: number } }>(`https://api.openweathermap.org/data/2.5/forecast?${qs}`),
    ]);
    if (!cur && !fc) return NextResponse.json({ error: "upstream unavailable" }, { status: 502, headers: NO_STORE });
    const offset = fc?.city.timezone ?? cur?.timezone ?? 0;

    const hourly: HourlyWeather[] = (fc?.list ?? []).map((e) => {
      const time = localISO(e.dt, offset);
      const w = e.weather[0];
      return {
        time,
        date: time.slice(0, 10),
        hour: Number(time.slice(11, 13)),
        minute: Number(time.slice(14, 16)),
        temp: Math.round(e.main.temp),
        feels: Math.round(e.main.feels_like),
        id: w?.id ?? 800,
        icon: w?.icon ?? "01d",
        description: w?.description ?? "",
        pop: Math.round((e.pop ?? 0) * 100),
        rain: Math.round(((e.rain?.["3h"] ?? 0) + (e.snow?.["3h"] ?? 0)) * 10) / 10,
        night: e.sys?.pod ? e.sys.pod === "n" : (w?.icon ?? "").endsWith("n"),
      };
    });

    const current: CurrentWeather | null = cur
      ? {
          temp: Math.round(cur.main.temp),
          icon: cur.weather[0]?.icon ?? "01d",
          description: cur.weather[0]?.description ?? "",
          id: cur.weather[0]?.id ?? 800,
          feels_like: Math.round(cur.main.feels_like),
          humidity: Math.round(cur.main.humidity),
          wind: Math.round((cur.wind?.speed ?? 0) * 10) / 10,
          time: localISO(cur.dt, offset),
          sunrise: cur.sys?.sunrise ? localISO(cur.sys.sunrise, offset) : null,
          sunset: cur.sys?.sunset ? localISO(cur.sys.sunset, offset) : null,
          night: cur.sys?.sunrise && cur.sys?.sunset ? cur.dt < cur.sys.sunrise || cur.dt > cur.sys.sunset : (cur.weather[0]?.icon ?? "").endsWith("n"),
        }
      : null;

    const byDate = new Map<string, HourlyWeather[]>();
    hourly.forEach((h) => byDate.set(h.date, [...(byDate.get(h.date) ?? []), h]));
    const raw = new Map<string, ForecastEntry[]>();
    fc?.list.forEach((e) => {
      const d = localISO(e.dt, offset).slice(0, 10);
      raw.set(d, [...(raw.get(d) ?? []), e]);
    });

    const today = localISO(Math.floor(Date.now() / 1000), offset).slice(0, 10);
    // 예보 끝자락의 하루는 한두 구간뿐이라 최저·최고가 왜곡되므로 뺀다
    const dated = Array.from(byDate.entries()).filter(([date, entries], i, all) => !(i === all.length - 1 && i > 0 && date !== today && entries.length < 4));
    const daily: DailyWeather[] = dated.map(([date, entries]) => {
      const src = raw.get(date) ?? [];
      const temps = [...src.map((e) => e.main.temp_min), ...src.map((e) => e.main.temp_max)];
      // 오늘 예보는 남은 시간대만 있어서 현재 기온이 범위를 벗어날 수 있다
      if (date === today && current) temps.push(current.temp);
      const main = dominant(entries);
      const pop = Math.max(...entries.map((e) => e.pop));
      return {
        date,
        min: Math.round(Math.min(...temps)),
        max: Math.round(Math.max(...temps)),
        icon: main.icon.replace("n", "d"),
        description: main.description,
        id: main.id,
        pop,
        precip: entries.some((e) => isWet(e.id) && (e.pop >= 30 || e.rain >= 0.5)),
        rain: Math.round(entries.reduce((s, e) => s + e.rain, 0) * 10) / 10,
      };
    });

    const partial = !cur || !fc;
    return NextResponse.json(
      { configured: true, current, daily, hourly, timezoneOffset: offset, ...(partial ? { partial } : {}) } satisfies WeatherResponse,
      { headers: partial ? NO_STORE : { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ error: "weather failed" }, { status: 502, headers: NO_STORE });
  }
}
