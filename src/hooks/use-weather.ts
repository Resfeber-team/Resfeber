"use client";

import { useEffect, useState } from "react";
import type { WeatherResponse } from "@/app/api/weather/route";

const memo = new Map<string, Promise<WeatherResponse>>();

export function useWeather(lat: number | null, lng: number | null) {
  const [data, setData] = useState<WeatherResponse | null>(null);
  useEffect(() => {
    if (lat == null || lng == null) return;
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    if (!memo.has(key)) {
      memo.set(
        key,
        fetch(`/api/weather?lat=${lat}&lng=${lng}`)
          .then((r) => r.json() as Promise<WeatherResponse>)
          .catch(() => {
            memo.delete(key);
            return { configured: false, current: null, daily: [] };
          })
      );
    }
    let alive = true;
    memo.get(key)!.then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [lat, lng]);
  return data;
}
