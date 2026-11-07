"use client";

import { useEffect, useMemo, useState } from "react";
import { useTrip } from "@/components/trip/trip-provider";
import { useWeather } from "@/hooks/use-weather";
import { todayISO, tripDays } from "@/lib/date";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 시차(초) 기준 현지 날짜. 시차를 모르면 기기 날짜 */
function localDate(offset: number | undefined, now = Date.now()) {
  return offset == null ? todayISO() : new Date(now + offset * 1000).toISOString().slice(0, 10);
}

/** 현지 자정이 지나거나 앱으로 돌아오면 "오늘"을 다시 계산한다 */
function useLocalToday(offset: number | undefined) {
  const [today, setToday] = useState(() => localDate(offset));
  useEffect(() => {
    const update = () => setToday(localDate(offset));
    update();
    const now = Date.now();
    const shift = (offset ?? -new Date().getTimezoneOffset() * 60) * 1000;
    const untilMidnight = DAY_MS - ((now + shift) % DAY_MS) + 1000;
    const timer = window.setTimeout(update, untilMidnight);
    const onVisible = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [offset, today]);
  return today;
}

/** 현재 여행지의 날씨 + 여행 날짜 정보 */
export function useTripWeather() {
  const { trip } = useTrip();
  const weather = useWeather(trip.dest_lat, trip.dest_lng);
  const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);
  const hasCoords = trip.dest_lat != null && trip.dest_lng != null;
  const hourly = weather?.hourly ?? [];
  const daily = weather?.daily ?? [];
  // 여행지 현지 기준 오늘
  const localToday = useLocalToday(weather?.timezoneOffset);
  const lastForecast = daily[daily.length - 1]?.date ?? null;
  return {
    trip,
    weather,
    hourly,
    daily,
    days,
    localToday,
    lastForecast,
    hasCoords,
    loading: hasCoords && weather == null,
    available: hasCoords && !!weather?.configured && (daily.length > 0 || !!weather.current),
  };
}
