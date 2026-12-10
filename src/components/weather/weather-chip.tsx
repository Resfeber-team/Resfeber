"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import dynamic from "next/dynamic";
const WeatherSheet=dynamic(()=>import("@/components/weather/weather-sheet").then(m=>m.WeatherSheet),{ssr:false});
import { useTripWeather } from "@/components/weather/use-trip-weather";
import { CloudSun } from "@/components/icons";
import { conditionFor } from "@/lib/weather";
import { cn } from "@/lib/utils";
export function WeatherChip({ className }: {
    className?: string;
}) {
    const translateUI = useTranslation();
    const { weather, loading, hasCoords } = useTripWeather();
    const [open, setOpen] = useState(false);
    const cur = weather?.current;
    const condition = cur ? conditionFor(cur.id, cur.night) : null;
    const Icon = condition?.Icon ?? CloudSun;
    return <><button type="button" onClick={() => setOpen(true)} aria-label={translateUI("여행지 날씨 자세히 보기")} className={cn("solid-panel lg:glass-panel press inline-flex h-[52px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold", className)}>
      <Icon aria-hidden weight="duotone" className="h-5 w-5" style={{color:condition?.tint ?? "#64748B"}}/>
      <span className="tabular">{cur ? `${cur.temp}°` : loading ? "…" : translateUI(hasCoords ? "날씨" : "여행지 설정")}</span>
    </button>{open&&<WeatherSheet open={open} onOpenChange={setOpen}/>}</>;
}
