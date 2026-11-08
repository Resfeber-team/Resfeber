"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, CloudSun } from "@/components/icons";
import { BottomSheet } from "@/components/ui/sheet";
import { refreshWeather } from "@/hooks/use-weather";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Skeleton } from "@/components/ui/card";
import type { CurrentWeather, DailyWeather, HourlyWeather } from "@/app/api/weather/route";
import { WeatherHero } from "@/components/weather/weather-hero";
import { useTripWeather } from "@/components/weather/use-trip-weather";
import { TIP_TONE, conditionFor, dayLabel, daysBetween, forecastAvailableFrom, hourLabel, outdoorUnfriendly, tempColor, weatherTips, type WeatherTip, } from "@/lib/weather";
import { cn } from "@/lib/utils";
/** 일정 화면의 스와이프 제스처로 터치가 새지 않게 막는다 */
const stopTouch = { onTouchStart: (e: React.TouchEvent) => e.stopPropagation(), onTouchEnd: (e: React.TouchEvent) => e.stopPropagation() };
type Slot = {
    key: string;
    label: string;
    temp: number;
    id: number;
    night: boolean;
    pop: number;
    now?: boolean;
    bad?: "rain" | "temp";
};
function toSlot(h: HourlyWeather): Slot {
    const bad = outdoorUnfriendly(h) ? (h.pop >= 50 || h.id < 300 ? "rain" : "temp") : undefined;
    return { key: h.time, label: hourLabel(h), temp: h.temp, id: h.id, night: h.night, pop: h.pop, bad };
}
export function HourlyStrip({ slots, dark }: {
    slots: Slot[];
    dark?: boolean;
}) {
    const translateUI = useTranslation();
    return (<ul {...stopTouch} data-vaul-no-drag="" aria-label={translateUI("시간대별 예보")} className="no-scrollbar -mx-1 flex snap-x gap-1 overflow-x-auto px-1">
      {translateUI(slots.map((s, i) => {
            const c = conditionFor(s.id, s.night);
            return (<motion.li key={s.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.025, duration: 0.25 }} className={cn("flex w-[54px] shrink-0 snap-start flex-col items-center gap-1 rounded-2xl py-2.5", s.now && (dark ? "bg-white/15" : "bg-primary/[0.07]"), !s.now && s.bad === "rain" && (dark ? "bg-white/10" : "bg-sky-soft"), !s.now && s.bad === "temp" && (dark ? "bg-white/10" : "bg-accent-soft"))}>
            <span className="sr-only">
              {translateUI(s.now ? "지금" : s.label)} {translateUI(c.label)}{translateUI(", 기온 ")}{translateUI(s.temp)}{translateUI("도, 강수확률 ")}{translateUI(s.pop)}%{translateUI(s.bad ? ", 야외 활동 불편" : "")}
            </span>
            <span aria-hidden className={cn("text-xs font-semibold", dark ? "text-white/75" : s.now ? "text-primary" : "text-ink-muted")}>
              {translateUI(s.now ? "지금" : s.label)}
            </span>
            <c.Icon aria-hidden weight="duotone" className="h-7 w-7" style={{ color: dark ? c.accent : c.tint }}/>
            <span aria-hidden className={cn("h-4 text-[11px] font-bold tabular", dark ? "text-sky-soft" : "text-secondary")}>
              {translateUI(s.pop >= 20 ? `${s.pop}%` : "")}
            </span>
            <span aria-hidden className="text-[15px] font-bold tabular">
              {translateUI(s.temp)}°
            </span>
          </motion.li>);
        }))}
    </ul>);
}
function RangeBar({ min, max, lo, hi, now }: {
    min: number;
    max: number;
    lo: number;
    hi: number;
    now?: number;
}) {
    const translateUI = useTranslation();
    const span = Math.max(1, hi - lo);
    const left = ((min - lo) / span) * 100;
    const width = Math.max(6, ((max - min) / span) * 100);
    return (<div className="relative h-[5px] flex-1 rounded-full bg-ink/[0.07]">
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: "spring", stiffness: 260, damping: 30 }} className="absolute inset-y-0 origin-left rounded-full" style={{ left: `${left}%`, width: `${width}%`, background: `linear-gradient(90deg, ${tempColor(min)}, ${tempColor(max)})` }}/>
      {translateUI(now != null && (<span className="absolute top-1/2 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-ink/70" style={{ left: `${((Math.min(max, Math.max(min, now)) - lo) / span) * 100}%` }}/>))}
    </div>);
}
export function TipList({ tips, compact }: {
    tips: WeatherTip[];
    compact?: boolean;
}) {
    const translateUI = useTranslation();
    return (<ul className={cn("flex flex-col", compact ? "gap-1.5" : "gap-2")}>
      {translateUI(tips.map((t) => {
            const tone = TIP_TONE[t.tone];
            return (<li key={t.key} className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: tone.bg, color: tone.fg }}>
              <t.Icon aria-hidden weight="duotone" className="h-5 w-5"/>
            </span>
            <span className="text-sm font-semibold leading-snug">{translateUI(t.text)}</span>
          </li>);
        }))}
    </ul>);
}
function Section({ title, right, children }: {
    title: string;
    right?: React.ReactNode;
    children: React.ReactNode;
}) {
    const translateUI = useTranslation();
    return (<section className="rounded-3xl bg-fill p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold text-ink-muted">{translateUI(title)}</h3>
        {translateUI(right)}
      </div>
      {translateUI(children)}
    </section>);
}
function hourlySummary(slots: Slot[]) {
    const wet = slots.find((s) => s.pop >= 50);
    if (wet)
        return `${wet.now ? "지금" : `${wet.label}쯤`} 비 소식이 있어요`;
    const hot = slots.find((s) => s.bad === "temp");
    if (hot)
        return `${hot.now ? "지금" : hot.label} 전후로 기온이 극단적이에요`;
    return "비 소식 없이 무난해요";
}
export function WeatherSheet({ open, onOpenChange, focusDate }: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    focusDate?: string | null;
}) {
    const translateUI = useTranslation();
    const { trip, weather, hourly, daily, days, localToday, lastForecast, loading } = useTripWeather();
    const [selected, setSelected] = useState<string | null>(null);
    // 열릴 때만 초기 날짜를 정한다 (새로고침으로 사용자가 고른 날짜가 바뀌지 않게)
    useEffect(() => {
        if (open)
            setSelected(focusDate ?? null);
    }, [open, focusDate]);
    // 고른 날짜가 예보에서 빠졌을 때만 오늘로 되돌린다
    useEffect(() => {
        if (selected && daily.length > 0 && !daily.some((d) => d.date === selected))
            setSelected(null);
    }, [selected, daily]);
    const current: CurrentWeather | null = weather?.current ?? null;
    const activeDate = selected ?? localToday;
    const today = daily.find((d) => d.date === localToday);
    const activeDay = daily.find((d) => d.date === activeDate) ?? today ?? daily[0];
    const slots = useMemo<Slot[]>(() => {
        if (activeDate === localToday) {
            const now = current ? [{ key: "now", label: "지금", temp: current.temp, id: current.id, night: current.night, pop: hourly[0]?.pop ?? 0, now: true }] : [];
            return [...now, ...hourly.slice(0, 8).map(toSlot)];
        }
        return hourly.filter((h) => h.date === activeDate).map(toSlot);
    }, [activeDate, localToday, current, hourly]);
    const lo = Math.min(...daily.map((d) => d.min));
    const hi = Math.max(...daily.map((d) => d.max));
    const place = trip.destination ?? translateUI("여행지");
    const beforeTrip = lastForecast != null && trip.start_date > lastForecast;
    const firstHidden = lastForecast ? days.find((d) => d > lastForecast && d >= localToday) : undefined;
    const tips = activeDay ? weatherTips(activeDay, hourly.filter((h) => h.date === activeDay.date), activeDay.date === localToday ? current : null) : [];
    const activeLabel = activeDay ? dayLabel(activeDay.date, days, localToday) : null;
    return (<span className="contents" {...stopTouch}>
      <BottomSheet open={open} onOpenChange={onOpenChange} title={translateUI(`${place} 날씨`)} description={translateUI("여행지 현지 날씨예요")} bodyClassName="flex flex-col gap-3 pt-2">
        {translateUI(loading ? (<>
            <Skeleton className="h-[260px] rounded-[28px]"/>
            <Skeleton className="h-[150px] rounded-3xl"/>
            <Skeleton className="h-[240px] rounded-3xl"/>
          </>) : !weather?.configured ? (<div className="space-y-3 py-6 text-center"><p className="text-sm text-ink-muted">{translateUI(trip.dest_lat == null || trip.dest_lng == null ? "여행지 위치가 없어 날씨를 표시할 수 없어요. 설정에서 여행지를 저장해 주세요." : "날씨 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.")}</p>{translateUI(trip.dest_lat != null && trip.dest_lng != null ? <Button variant="soft" onClick={() => refreshWeather(trip.dest_lat, trip.dest_lng)}>{translateUI("다시 불러오기")}</Button> : <Button asChild variant="soft"><Link href={`/trips/${trip.id}/more/settings`}>{translateUI("여행지 설정")}</Link></Button>)}</div>) : (<>
            {translateUI(current && <WeatherHero place={place} current={current} today={today}/>)}

            {translateUI(beforeTrip && (<div className="flex items-center gap-3 rounded-3xl bg-brand-soft p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-primary shadow-card">
                  <CalendarDays weight="duotone" className="h-6 w-6"/>
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold">{translateUI("여행 5일 전부터 예보를 보여드려요")}</p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">{translateUI("여행까지")}<b className="font-bold text-primary tabular">{translateUI(daysBetween(localToday, trip.start_date))}{translateUI("일")}</b>{translateUI(" 남았어요 · ")}{translateUI(forecastAvailableFrom(trip.start_date))}{translateUI("부터 볼 수 있어요")}</p>
                </div>
              </div>))}

            {translateUI(slots.length > 0 && (<Section title={translateUI(activeDate === localToday ? "앞으로 24시간" : `${activeLabel?.full ?? ""} 시간대별`)} right={<span className="text-xs font-semibold text-ink-muted">{translateUI(hourlySummary(slots))}</span>}>
                <HourlyStrip slots={slots}/>
                {translateUI(slots.some((s) => s.bad) && (<p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-ink-subtle">
                    <span className="h-2.5 w-2.5 rounded-[4px] bg-sky-soft ring-1 ring-sky/40"/>{translateUI("색칠된 시간은 야외 활동이 불편할 수 있어요")}</p>))}
              </Section>))}

            {translateUI(tips.length > 0 && (<Section title={translateUI(activeDate === localToday ? "오늘 챙길 것" : `${activeLabel?.head ?? ""} 챙길 것`)}>
                <TipList tips={tips}/>
              </Section>))}

            {translateUI(daily.length > 0 && (<Section title={translateUI("5일 예보")} right={<span className="text-[11px] font-semibold text-ink-subtle">{translateUI("눌러서 시간대별 보기")}</span>}>
                <ul className="-mx-2 flex flex-col">
                  {translateUI(daily.map((d: DailyWeather) => {
                    const c = conditionFor(d.id);
                    const l = dayLabel(d.date, days, localToday);
                    const active = d.date === activeDate;
                    return (<li key={d.date}>
                        <button type="button" onClick={() => setSelected(d.date === localToday ? null : d.date)} aria-pressed={active} aria-label={translateUI(`${l.full} ${c.label}, 최저 ${d.min}도 최고 ${d.max}도, 강수확률 ${d.pop}%`)} className={cn("flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors", active ? "bg-white shadow-card" : "active:bg-white/60")}>
                          <span className="w-[86px] shrink-0">
                            <span className={cn("block text-[15px] font-bold", l.tripDay ? "text-primary" : "text-ink")}>{translateUI(l.head)}</span>
                            <span className="block text-[11px] font-medium text-ink-muted tabular">{translateUI(l.short)}</span>
                          </span>
                          <span className="flex w-9 shrink-0 flex-col items-center">
                            <c.Icon aria-hidden weight="duotone" className="h-6 w-6" style={{ color: c.tint }}/>
                            {translateUI(d.pop >= 30 && <span className="text-[10px] font-bold text-secondary tabular">{translateUI(d.pop)}%</span>)}
                          </span>
                          <span className="w-8 shrink-0 text-right text-[15px] font-semibold text-ink-muted tabular">{translateUI(d.min)}°</span>
                          <RangeBar min={d.min} max={d.max} lo={lo} hi={hi} now={d.date === localToday ? current?.temp : undefined}/>
                          <span className="w-8 shrink-0 text-[15px] font-bold tabular">{translateUI(d.max)}°</span>
                        </button>
                      </li>);
                }))}
                </ul>
                {translateUI(firstHidden && !beforeTrip && (<p className="mt-2 flex items-center gap-1.5 px-1 text-xs font-medium text-ink-muted">
                    <CloudSun aria-hidden weight="duotone" className="h-4 w-4 shrink-0"/>
                    {translateUI(dayLabel(firstHidden, days).head)}{translateUI(" 날씨는 ")}{translateUI(forecastAvailableFrom(firstHidden))}{translateUI("부터 볼 수 있어요")}</p>))}
              </Section>))}
          </>))}
      </BottomSheet>
    </span>);
}
