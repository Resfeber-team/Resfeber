"use client";

import { useMemo } from "react";
import { useTrip } from "@/components/trip/trip-provider";
import { useWeather } from "@/hooks/use-weather";
import { todayISO, tripDays } from "@/lib/date";

/** 현재 여행지의 날씨 + 여행 날짜 정보 */
export function useTripWeather() {
  const { trip } = useTrip();
  const weather = useWeather(trip.dest_lat, trip.dest_lng);
  const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);
  const hasCoords = trip.dest_lat != null && trip.dest_lng != null;
  const hourly = weather?.hourly ?? [];
  const daily = weather?.daily ?? [];
  // 여행지 현지 기준 오늘
  const localToday = weather?.current?.time.slice(0, 10) ?? hourly[0]?.date ?? todayISO();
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
