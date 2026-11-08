"use client";

import { useEffect, useState } from "react";
import type { WeatherResponse } from "@/app/api/weather/route";

/** 30분이 지나면 다시 불러온다 */
const STALE_MS = 30 * 60 * 1000;
const RETRY_MS = 60 * 1000;

type Entry = { data: WeatherResponse | null; at: number; pending: Promise<void> | null; listeners: Set<() => void>; timer:ReturnType<typeof setInterval>|null };
const store = new Map<string, Entry>();

const keyOf = (lat: number, lng: number) => `${lat.toFixed(2)},${lng.toFixed(2)}`;

function entry(key: string) {
  let e = store.get(key);
  if (!e) {
    e = { data: null, at: 0, pending: null, listeners: new Set(),timer:null };
    store.set(key, e);
  }
  return e;
}

function ensure(lat: number, lng: number) {
  const e = entry(keyOf(lat, lng));
  if (e.pending || (e.data && Date.now() - e.at < STALE_MS)) return;
  e.pending = fetch(`/api/weather?lat=${lat}&lng=${lng}`)
    .then((r) => (r.ok ? (r.json() as Promise<WeatherResponse>) : Promise.reject(new Error(String(r.status)))))
    .then((d) => {
      const prev = e.data;
      if (d.partial && prev?.configured) {
        // 일부만 받아왔으면 빠진 쪽은 이전 데이터를 유지
        const hasForecast = (d.hourly?.length ?? 0) > 0;
        e.data = {
          ...prev,
          ...d,
          current: d.current ?? prev.current,
          daily: hasForecast ? d.daily : prev.daily,
          hourly: hasForecast ? d.hourly : prev.hourly,
          timezoneOffset: d.timezoneOffset ?? prev.timezoneOffset,
        };
      } else e.data = d;
      // 일부 실패면 1분 뒤 다시 시도
      e.at = d.partial ? Date.now() - STALE_MS + RETRY_MS : Date.now();
    })
    .catch(() => {
      // 실패하면 기존 데이터를 유지하고 1분 뒤 다시 시도
      if (!e.data) e.data = { configured: false, current: null, daily: [], hourly: [] };
      e.at = Date.now() - STALE_MS + RETRY_MS;
    })
    .finally(() => {
      e.pending = null;
      e.listeners.forEach((l) => l());
    });
}

export function useWeather(lat: number | null, lng: number | null) {
  const [data, setData] = useState<WeatherResponse | null>(() => (lat != null && lng != null ? store.get(keyOf(lat, lng))?.data ?? null : null));

  useEffect(() => {
    if (lat == null || lng == null) { setData(null); return; }
    const e = entry(keyOf(lat, lng));
    const sync = () => setData(e.data);
    sync();
    e.listeners.add(sync);
    ensure(lat, lng);
    if(!e.timer)e.timer=setInterval(()=>{if(document.visibilityState==="visible")ensure(lat,lng);},RETRY_MS);
    return () => {
      e.listeners.delete(sync);
      if(e.listeners.size===0&&e.timer){clearInterval(e.timer);e.timer=null;}
    };
  }, [lat, lng]);

  return data;
}

export function refreshWeather(lat: number | null, lng: number | null) {
  if (lat == null || lng == null) return;
  const e = entry(keyOf(lat,lng)); e.at=0; ensure(lat,lng);
}

if(typeof document!=="undefined")document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible")return;store.forEach((e,key)=>{if(e.listeners.size){const [lat,lng]=key.split(",").map(Number);ensure(lat,lng);}});});
