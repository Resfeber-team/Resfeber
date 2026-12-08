"use client";
import {FARE_MODEL_VERSION} from "@/lib/transport-fares";
import { getClientLanguage } from "@/lib/i18n/client";

import { useEffect, useMemo, useState } from "react";
import type { DirectionsMode, DirectionsRoute } from "@/lib/server/directions";
import { arcPath, decodePolyline, type LatLng } from "@/lib/geo";
import { sortItems } from "@/lib/schedule";
import type { Marker, ScheduleItem } from "@/types/db";

export type { DirectionsRoute, DirectionsMode };

const memo = new Map<string, { at: number; p: Promise<unknown> }>();
const MEMO_TTL = 15 * 60e3;
function memoGet(key: string) {
  const m = memo.get(key);
  if (m && Date.now() - m.at < MEMO_TTL) return m.p;
  memo.delete(key);
  return undefined;
}

function storageGet<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const { at, v } = JSON.parse(raw) as { at: number; v: T };
    // 경로는 하루 동안 재사용
    return Date.now() - at < 864e5 ? v : undefined;
  } catch {
    return undefined;
  }
}
function storageSet(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
  } catch {
    // 저장 공간 부족은 무시
  }
}

const r5 = (p: LatLng) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

async function post<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/directions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "경로를 찾지 못했어요.");
  return data as T;
}

export function fetchDirections(from: LatLng, to: LatLng, mode: DirectionsMode | "AUTO", departureTime?: string): Promise<DirectionsRoute | null> {
  // 대중교통은 출발 시각(지정 없으면 현재 15분 단위)에 따라 결과가 달라진다
  const slot = mode === "TRANSIT" || mode === "AUTO" ? Math.floor(new Date(departureTime ?? Date.now()).getTime() / (15 * 60e3)) : 0;
  const key = `rf:dir:${FARE_MODEL_VERSION}:${getClientLanguage()}:${r5(from)}>${r5(to)}:${mode}:${slot}${departureTime && (mode === "TRANSIT" || mode === "AUTO") ? `:${departureTime}` : ""}`;
  const timeless = mode === "WALK" || mode === "DRIVE";
  const stored = timeless ? storageGet<DirectionsRoute | null>(key) : undefined;
  if (stored) return Promise.resolve(stored);
  const hit = memoGet(key);
  if (hit) return (hit as Promise<DirectionsRoute | null>).then((route) => {
    const requested = departureTime ? Date.parse(departureTime) : Date.now();
    if (route?.source === "transitous" && route.departureTime && Date.parse(route.departureTime) < requested) { memo.delete(key); return fetchDirections(from, to, mode, departureTime); }
    if (route?.source === "transitous" && route.arrivalTime && Number.isFinite(Date.parse(route.arrivalTime))) return { ...route, durationSec: Math.max(0, Math.round((Date.parse(route.arrivalTime) - requested) / 1000)) };
    return route;
  });
  const p = post<{ route: DirectionsRoute | null }>({ from, to, mode, departureTime })
    .then((d) => {
      if (timeless && d.route) storageSet(key, d.route);
      return d.route;
    })
    .catch((e) => {
      memo.delete(key);
      throw e;
    });
  memo.set(key, { at: Date.now(), p });
  return p;
}

export function fetchLegs(points: LatLng[]): Promise<(DirectionsRoute | null)[]> {
  const key = `rf:legs:v2:${FARE_MODEL_VERSION}:${getClientLanguage()}:${points.map(r5).join("|")}`;
  const stored = storageGet<(DirectionsRoute | null)[]>(key);
  if (stored && stored.every((route) => route?.mode !== "TRANSIT")) return Promise.resolve(stored);
  const hit = memoGet(key);
  if (hit) return (hit as Promise<(DirectionsRoute | null)[]>).then((routes) => {
    if (routes.some((route) => route?.source === "transitous" && route.departureTime && Date.parse(route.departureTime) < Date.now())) { memo.delete(key); return fetchLegs(points); }
    return routes;
  });
  const p = post<{ legs: (DirectionsRoute | null)[] }>({ points })
    .then((d) => {
      // 일부 구간이 실패했으면 다음에 다시 시도하도록 저장하지 않는다
      if (d.legs.every((route) => route && route.mode !== "TRANSIT")) storageSet(key, d.legs);
      return d.legs;
    })
    .catch((e) => {
      memo.delete(key);
      throw e;
    });
  memo.set(key, { at: Date.now(), p });
  return p;
}

export type Stop = { item: ScheduleItem; marker: Marker; order: number };

/** 하루 일정에서 지도에 표시할 수 있는 정류장 목록 (일정 순서) */
export function dayStops(items: ScheduleItem[], markers: Marker[], date: string): Stop[] {
  const byId = new Map(markers.map((m) => [m.id, m]));
  const out: Stop[] = [];
  sortItems(items.filter((i) => i.date === date)).forEach((item) => {
    const marker = item.marker_id ? byId.get(item.marker_id) : undefined;
    if (!marker) return;
    const prev = out[out.length - 1];
    if (prev && prev.marker.id === marker.id) return;
    out.push({ item, marker, order: out.length + 1 });
  });
  return out;
}

export type RouteLeg = { from: Stop; to: Stop; path: LatLng[]; route: DirectionsRoute | null };

/** 정류장 사이 실제 이동 경로 (실패한 구간은 곡선으로 대체) */
export function useDayLegs(stops: Stop[], enabled = true) {
  const [legs, setLegs] = useState<RouteLeg[] | null>(null);
  const [loading, setLoading] = useState(false);
  const signature = stops.map((s) => `${s.marker.id}@${r5(s.marker)}`).join("|");

  const points = useMemo(() => stops.map((s) => ({ lat: s.marker.lat, lng: s.marker.lng })), [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!enabled || stops.length < 2) {
      setLegs(stops.length < 2 ? [] : null);
      return;
    }
    let alive = true;
    setLoading(true);
    const fallback = () => stops.slice(1).map((to, i) => ({ from: stops[i], to, path: arcPath(stops[i].marker, to.marker), route: null }));
    fetchLegs(points)
      .then((routes) => {
        if (!alive) return;
        setLegs(
          stops.slice(1).map((to, i) => {
            const route = routes[i] ?? null;
            const path = route?.polyline ? decodePolyline(route.polyline) : arcPath(stops[i].marker, to.marker);
            return { from: stops[i], to, path, route };
          })
        );
      })
      .catch(() => alive && setLegs(fallback()))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [signature, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return { legs, loading };
}
