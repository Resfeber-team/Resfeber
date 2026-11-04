import { NextResponse } from "next/server";

type ForecastEntry = {
  dt: number;
  main: { temp: number; temp_min: number; temp_max: number };
  weather: { id: number; icon: string; description: string }[];
  pop?: number;
};

export type DailyWeather = { date: string; min: number; max: number; icon: string; description: string; pop: number; precip: boolean };
export type WeatherResponse = {
  configured: boolean;
  current: { temp: number; icon: string; description: string } | null;
  daily: DailyWeather[];
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const key = process.env.OPENWEATHERMAP_API_KEY;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  if (!key) return NextResponse.json({ configured: false, current: null, daily: [] } satisfies WeatherResponse);

  const qs = `lat=${lat}&lon=${lng}&units=metric&lang=kr&appid=${key}`;
  try {
    const [curRes, fcRes] = await Promise.all([
      fetch(`https://api.openweathermap.org/data/2.5/weather?${qs}`, { next: { revalidate: 1800 } }),
      fetch(`https://api.openweathermap.org/data/2.5/forecast?${qs}`, { next: { revalidate: 1800 } }),
    ]);
    const cur = curRes.ok ? await curRes.json() : null;
    const fc = fcRes.ok ? ((await fcRes.json()) as { list: ForecastEntry[]; city: { timezone: number } }) : null;

    const byDate = new Map<string, ForecastEntry[]>();
    const offset = fc?.city.timezone ?? 0;
    fc?.list.forEach((e) => {
      const date = new Date((e.dt + offset) * 1000).toISOString().slice(0, 10);
      byDate.set(date, [...(byDate.get(date) ?? []), e]);
    });

    const daily: DailyWeather[] = Array.from(byDate.entries()).map(([date, entries]) => {
      const midday =
        entries.find((e) => {
          const h = new Date((e.dt + offset) * 1000).getUTCHours();
          return h >= 11 && h <= 14;
        }) ?? entries[Math.floor(entries.length / 2)];
      const precip = entries.some((e) => e.weather[0] && e.weather[0].id < 700);
      return {
        date,
        min: Math.round(Math.min(...entries.map((e) => e.main.temp_min))),
        max: Math.round(Math.max(...entries.map((e) => e.main.temp_max))),
        icon: midday.weather[0]?.icon ?? "01d",
        description: midday.weather[0]?.description ?? "",
        pop: Math.round(Math.max(...entries.map((e) => e.pop ?? 0)) * 100),
        precip,
      };
    });

    return NextResponse.json({
      configured: true,
      current: cur ? { temp: Math.round(cur.main.temp), icon: cur.weather[0]?.icon ?? "01d", description: cur.weather[0]?.description ?? "" } : null,
      daily,
    } satisfies WeatherResponse);
  } catch {
    return NextResponse.json({ configured: true, current: null, daily: [] } satisfies WeatherResponse);
  }
}
