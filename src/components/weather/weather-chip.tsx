"use client";

import { useState } from "react";
import { WeatherSheet } from "@/components/weather/weather-sheet";
import { useTripWeather } from "@/components/weather/use-trip-weather";
import { conditionFor } from "@/lib/weather";
import { cn } from "@/lib/utils";

/** 지도 헤더 등에 두는 현재 날씨 알약. 누르면 날씨 시트가 열린다. */
export function WeatherChip({ className }: { className?: string }) {
  const { weather, loading, available } = useTripWeather();
  const [open, setOpen] = useState(false);
  if (loading) return <span className={cn("glass inline-block h-11 w-[76px] animate-pulse rounded-full shadow-float", className)} />;
  const cur = weather?.current;
  if (!available || !cur) return null;
  const c = conditionFor(cur.id, cur.night);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`현지 날씨 ${c.label} ${cur.temp}도, 자세히 보기`}
        className={cn("glass press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full pl-2.5 pr-3.5 text-[15px] font-bold text-ink shadow-float tabular", className)}
      >
        <c.Icon aria-hidden weight="duotone" className="h-6 w-6" style={{ color: c.tint }} />
        {cur.temp}°
      </button>
      <WeatherSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
