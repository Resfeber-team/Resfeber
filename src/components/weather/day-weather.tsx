"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useState } from "react";
import { ChevronRight, CloudSun, ThermometerCold, ThermometerHot, Umbrella } from "@/components/icons";
import { Skeleton } from "@/components/ui/card";
import { HourlyStrip, WeatherSheet } from "@/components/weather/weather-sheet";
import { WeatherBackdrop } from "@/components/weather/weather-hero";
import { useTripWeather } from "@/components/weather/use-trip-weather";
import { conditionFor, dayLabel, forecastAvailableFrom, hourAt, hourLabel, outdoorUnfriendly, weatherTips } from "@/lib/weather";
import type { ScheduleItem } from "@/types/db";
import { cn } from "@/lib/utils";
function useSheet() {
    const [open, setOpen] = useState(false);
    return { open, setOpen, onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(true)) };
}
/** 일정 상단: 선택한 날의 날씨 요약 카드 */
export function DayWeatherCard({ date }: {
    date: string;
}) {
    const translateUI = useTranslation();
    const { trip, weather, hourly, daily, days, localToday, loading, available } = useTripWeather();
    const sheet = useSheet();
    if (loading)
        return <Skeleton className="mt-3 h-[148px] rounded-3xl"/>;
    if (!available || date < localToday)
        return null;
    const day = daily.find((d) => d.date === date);
    const label = dayLabel(date, days, localToday);
    const place = trip.destination ?? translateUI("여행지");
    const sheetEl = <WeatherSheet open={sheet.open} onOpenChange={sheet.setOpen} focusDate={date}/>;
    if (!day) {
        const cur = weather?.current;
        const c = cur ? conditionFor(cur.id, cur.night) : null;
        return (<>
        <div role="button" tabIndex={0} onClick={() => sheet.setOpen(true)} onKeyDown={sheet.onKeyDown} className="press mt-3 flex min-h-[64px] cursor-pointer items-center gap-3 rounded-3xl bg-white p-3 pr-4 shadow-card">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-primary">
            <CloudSun weight="duotone" className="h-6 w-6"/>
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">
              {translateUI(label.tripDay ? `Day ${label.tripDay}` : label.short)}{translateUI(" 날씨는 ")}{translateUI(forecastAvailableFrom(date))}{translateUI("부터 볼 수 있어요")}</p>
            {translateUI(cur && c && (<p className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-muted">{translateUI("지금")}{translateUI(place)}
                <c.Icon aria-hidden weight="duotone" className="h-4 w-4" style={{ color: c.tint }}/>
                <b className="font-bold text-ink tabular">{translateUI(cur.temp)}°</b> {translateUI(c.label)}
              </p>))}
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle"/>
        </div>
        {translateUI(sheetEl)}
      </>);
    }
    const cond = conditionFor(day.id);
    const hours = hourly.filter((h) => h.date === date);
    const tip = weatherTips(day, hours, date === localToday ? weather?.current : null)[0];
    return (<>
      <div role="button" tabIndex={0} onClick={() => sheet.setOpen(true)} onKeyDown={sheet.onKeyDown} aria-label={translateUI(`${label.full} 날씨 자세히 보기`)} className="relative isolate mt-3 cursor-pointer overflow-hidden rounded-3xl text-white shadow-card transition-transform duration-150 ease-spring active:scale-[0.98]">
        <WeatherBackdrop cond={cond}/>
        <div className="relative flex items-center gap-3 px-4 pt-3.5">
          <cond.Icon aria-hidden weight="duotone" className="h-11 w-11 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.15)]" style={{ color: cond.accent }}/>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white/75">
              {translateUI(label.full)} · {translateUI(place)}
            </p>
            <p className="flex items-baseline gap-2">
              <span className="text-lg font-bold">{translateUI(cond.label)}</span>
              <span className="text-[15px] font-semibold tabular">
                {translateUI(day.max)}°<span className="text-white/60"> / {translateUI(day.min)}°</span>
              </span>
            </p>
          </div>
          <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular backdrop-blur-md", day.pop >= 50 ? "bg-white text-secondary" : "bg-white/15 text-white")}>
            <Umbrella weight="bold" className="h-3.5 w-3.5"/>
            {translateUI(day.pop)}%
          </span>
        </div>
        {translateUI(hours.length > 0 && (<div className="relative mt-2 px-3">
            <HourlyStrip dark slots={hours.map((h) => ({ key: h.time, label: hourLabel(h), temp: h.temp, id: h.id, night: h.night, pop: h.pop, bad: outdoorUnfriendly(h) ? "rain" : undefined }))}/>
          </div>))}
        {translateUI(tip && (<div className="relative mx-3 mb-3 mt-2 flex items-center gap-2 rounded-2xl bg-white/[0.14] px-3 py-2 ring-1 ring-inset ring-white/15 backdrop-blur-md">
            <tip.Icon aria-hidden weight="duotone" className="h-[18px] w-[18px] shrink-0"/>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{translateUI(tip.text)}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/60"/>
          </div>))}
      </div>
      {translateUI(sheetEl)}
    </>);
}
/** 날짜 칩 아래: 아이콘 + 최고 기온 */
export function DayWeatherMini({ date }: {
    date: string;
}) {
    const translateUI = useTranslation();
    const { daily, available } = useTripWeather();
    const day = available ? daily.find((d) => d.date === date) : undefined;
    if (!day)
        return null;
    const c = conditionFor(day.id);
    return (<span className="inline-flex items-center gap-0.5 text-[11px] font-bold tabular" title={translateUI(`${c.label} ${day.max}° / ${day.min}° · 강수 ${day.pop}%`)}>
      <c.Icon aria-hidden weight="fill" className="h-3.5 w-3.5" style={{ color: c.tint }}/>
      <span aria-hidden>{translateUI(day.max)}°</span>
      <span className="sr-only">
        {translateUI(c.label)}{translateUI(", 최고 ")}{translateUI(day.max)}{translateUI("도 최저 ")}{translateUI(day.min)}{translateUI("도, 강수확률 ")}{translateUI(day.pop)}%
      </span>
    </span>);
}
/** 타임라인 시간 아래: 그 시각 비·더위·추위 경고 */
export function ItemWeatherHint({ item, date }: {
    item: ScheduleItem;
    date: string;
}) {
    const translateUI = useTranslation();
    const { hourly, available } = useTripWeather();
    if (!available || !item.time)
        return null;
    const h = hourAt(hourly, date, item.time);
    if (!h)
        return null;
    const c = conditionFor(h.id, h.night);
    let tone: string;
    let Icon = c.Icon;
    let text: string;
    let spoken: string;
    if (h.pop >= 40) {
        tone = "bg-sky-soft text-secondary";
        text = `${h.pop}%`;
        spoken = `${c.label}, 강수확률 ${h.pop}%`;
    }
    else if (h.temp >= 32) {
        tone = "bg-accent-soft text-accent";
        Icon = ThermometerHot;
        text = `${h.temp}°`;
        spoken = `더위 주의, 기온 ${h.temp}도`;
    }
    else if (h.feels <= -5) {
        tone = "bg-primary/10 text-primary";
        Icon = ThermometerCold;
        text = `${h.feels}°`;
        spoken = `추위 주의, 체감 ${h.feels}도`;
    }
    else
        return null;
    return (<span className={cn("flex max-w-[44px] items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular", tone)} title={translateUI(`${hourLabel(h)} ${c.label} · ${h.temp}° · 강수 ${h.pop}%`)}>
      <Icon aria-hidden weight="fill" className="h-3 w-3 shrink-0"/>
      <span aria-hidden>{translateUI(text)}</span>
      <span className="sr-only">
        {translateUI(hourLabel(h))}{translateUI(" 날씨: ")}{translateUI(spoken)}
      </span>
    </span>);
}
/** 여행 중 비·눈 소식 알림 */
export function WeatherRainAlert() {
    const translateUI = useTranslation();
    const { daily, days, localToday, available } = useTripWeather();
    const sheet = useSheet();
    if (!available)
        return null;
    const wet = daily.filter((d) => d.precip && d.pop >= 40 && d.date >= localToday && days.includes(d.date));
    if (wet.length === 0)
        return null;
    const snow = wet.every((d) => conditionFor(d.id).kind === "snow");
    const names = wet.map((d) => (d.date === localToday ? "오늘" : `Day ${days.indexOf(d.date) + 1}`));
    const title = `${names.slice(0, 3).join(" · ")}${names.length > 3 ? " 외" : ""} ${snow ? "눈" : "비"} 소식`;
    return (<>
      <button type="button" onClick={() => sheet.setOpen(true)} className="press mt-3 flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-sky-soft to-[#EEF0FF] px-3 py-2.5 text-left ring-1 ring-inset ring-sky/25">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-white shadow-[0_6px_14px_-6px_rgba(2,132,199,0.7)]">
          <Umbrella weight="fill" className="h-5 w-5"/>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-ink">{translateUI(title)}</span>
          <span className="block truncate text-xs text-ink-muted">{translateUI("실내 일정을 고려해 보세요 · 최대 ")}{translateUI(Math.max(...wet.map((d) => d.pop)))}%</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle"/>
      </button>
      <WeatherSheet open={sheet.open} onOpenChange={sheet.setOpen} focusDate={wet[0].date}/>
    </>);
}
/** 일정 화면 헤더 슬롯용 묶음 */
export function ScheduleWeather({ date }: {
    date: string;
}) {
    return (<>
      <WeatherRainAlert />
      <DayWeatherCard date={date}/>
    </>);
}
