"use client";

/* eslint-disable @next/next/no-img-element */
import { Umbrella } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { useWeather } from "@/hooks/use-weather";
import { cn } from "@/lib/utils";

function icon(code: string) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`;
}

export function WeatherWidget({ date }: { date: string }) {
  const { trip } = useTrip();
  const weather = useWeather(trip.dest_lat, trip.dest_lng);
  if (!weather?.configured || trip.dest_lat == null) return null;
  const day = weather.daily.find((d) => d.date === date);

  return (
    <div className={cn("mt-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-sm ring-1 ring-border/60", day?.precip && "ring-accent/50")}>
      {day ? (
        <>
          <img src={icon(day.icon)} alt="" width={48} height={48} className="-my-1 h-12 w-12" />
          <div className="flex-1">
            <p className="text-sm font-bold">
              {day.max}° <span className="font-semibold text-ink-muted">/ {day.min}°</span>
            </p>
            <p className="text-xs text-ink-muted">
              {trip.destination ?? "여행지"} · {day.description} · 강수 {day.pop}%
            </p>
          </div>
          {day.precip && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">
              <Umbrella className="h-3.5 w-3.5" />
              우산 챙기기
            </span>
          )}
        </>
      ) : (
        <p className="py-2 text-xs text-ink-muted">날씨 예보는 5일 이내 날짜부터 확인할 수 있어요.</p>
      )}
    </div>
  );
}

export function WeatherBadge() {
  const { trip } = useTrip();
  const weather = useWeather(trip.dest_lat, trip.dest_lng);
  if (!weather?.current) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-surface pr-2.5 text-sm font-bold text-primary" title={weather.current.description}>
      <img src={icon(weather.current.icon)} alt="" width={32} height={32} className="h-8 w-8" />
      {weather.current.temp}°
    </span>
  );
}
