"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { WeatherSheet } from "@/components/weather/weather-sheet";
import { useTripWeather } from "@/components/weather/use-trip-weather";
import { CloudSun, ChevronRight } from "@/components/icons";
import { conditionFor } from "@/lib/weather";
import { cn } from "@/lib/utils";
export function WeatherChip({ className }: {
    className?: string;
}) {
    const translateUI = useTranslation();
    const { trip, weather, loading, daily, localToday, hasCoords } = useTripWeather();
    const [open, setOpen] = useState(false);
    const cur = weather?.current;
    const today = daily.find((d) => d.date === localToday);
    const condition = cur ? conditionFor(cur.id, cur.night) : null;
    const Icon = condition?.Icon ?? CloudSun;
    return <><button type="button" onClick={() => setOpen(true)} aria-label={translateUI("여행지 날씨 자세히 보기")} className={cn("flex min-h-16 w-full max-w-[340px] items-center gap-3 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 text-left shadow-sm", className)}>
    <Icon aria-hidden weight="duotone" className="h-8 w-8 shrink-0" style={{ color: condition?.tint ?? "#64748B" }}/>
    <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-ink-muted">{trip.destination || translateUI("여행지")}{translateUI(" 현지 날씨")}</span><span className="block truncate text-sm font-semibold">{translateUI(loading ? "날씨를 불러오고 있어요" : cur ? `${translateUI(condition?.label)} · ${cur.temp}°` : !hasCoords ? "여행지를 설정해 주세요" : "날씨 정보 다시 불러오기")}</span></span>
    {translateUI(today && <span className="shrink-0 text-right text-xs tabular"><span className="block">{translateUI("최고 ")}{translateUI(today.max)}°</span><span className="text-ink-muted">{translateUI("최저 ")}{translateUI(today.min)}°</span></span>)}<ChevronRight className="h-4 w-4 shrink-0 text-ink-muted"/>
  </button><WeatherSheet open={open} onOpenChange={setOpen}/></>;
}
