"use client";

import { useEffect, useState } from "react";
import type { WeatherResponse } from "@/app/api/weather/route";

/** 30분이 지나면 다시 불러온다 */
const STALE_MS = 30 * 60 * 1000;

type Entry = { data: WeatherResponse | null; at: number; pending: Promise<void> | null; listeners: Set<() => void> };
const store = new Map<string, Entry>();

const keyOf = (lat: number, lng: number) => `${lat.toFixed(2)},${lng.toFixed(2)}`;

function entry(key: string) {
  let e = store.get(key);
  if (!e) {
    e = { data: null, at: 0, pending: null, listeners: new Set() };
    store.set(key, e);
  }
  return e;
}

function ensure(lat: number, lng: number) {
  const e = entry(keyOf(lat, lng));
  if (e.pending || (e.data && Date.now() - e.at < STALE_MS)) return;
  e.pending = fetch(`/api/weather?lat=${lat}&lng=${lng}`)
    .then((r) => (r.ok ? (r.json() as Promise<WeatherResponse>) : Promise.reject()))
    .then((d) => {
      e.data = d;
      e.at = Date.now();
    })
    .catch(() => {
      // 실패하면 기존 데이터를 유지하고 다음 기회에 다시 시도
      if (!e.data) e.data = { configured: false, current: null, daily: [], hourly: [] };
      e.at = Date.now() - STALE_MS + 60 * 1000;
    })
    .finally(() => {
      e.pending = null;
      e.listeners.forEach((l) => l());
    });
}

export function useWeather(lat: number | null, lng: number | null) {
  const [data, setData] = useState<WeatherResponse | null>(() => (lat != null && lng != null ? store.get(keyOf(lat, lng))?.data ?? null : null));

  useEffect(() => {
    if (lat == null || lng == null) return;
    const e = entry(keyOf(lat, lng));
    const sync = () => setData(e.data);
    sync();
    e.listeners.add(sync);
    ensure(lat, lng);
    const refresh = () => document.visibilityState === "visible" && ensure(lat, lng);
    const timer = window.setInterval(refresh, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      e.listeners.delete(sync);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lat, lng]);

  return data;
}
