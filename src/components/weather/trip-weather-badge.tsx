"use client";

import { useWeather } from "@/hooks/use-weather";
import { conditionFor } from "@/lib/weather";

/** 여행 목록 카드: 여행지 현재 날씨 */
export function TripWeatherBadge({ lat, lng }: { lat: number; lng: number }) {
  const weather = useWeather(lat, lng);
  if (weather == null) return <span className="h-9 w-[60px] shrink-0 animate-pulse rounded-full bg-fill" />;
  const cur = weather.current;
  if (!cur) return null;
  const c = conditionFor(cur.id, cur.night);
  return (
    <span className="flex shrink-0 flex-col items-end" title={`현지 날씨 ${c.label}`}>
      <span className="inline-flex h-9 items-center gap-1 rounded-full bg-fill pl-2 pr-3 text-[15px] font-bold tabular">
        <c.Icon aria-hidden weight="duotone" className="h-5 w-5" style={{ color: c.tint }} />
        {cur.temp}°
      </span>
      <span className="mt-0.5 pr-1 text-[10px] font-semibold text-ink-subtle">현지 {c.label}</span>
    </span>
  );
}
