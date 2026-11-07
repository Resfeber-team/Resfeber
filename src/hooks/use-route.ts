"use client";

import { useEffect, useMemo, useState } from "react";
import type { DirectionsMode, DirectionsRoute } from "@/lib/server/directions";
import { arcPath, decodePolyline, type LatLng } from "@/lib/geo";
import { sortItems } from "@/lib/schedule";
import type { Marker, ScheduleItem } from "@/types/db";

export type { DirectionsRoute, DirectionsMode };

const memo = new Map<string, Promise<unknown>>();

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

export function fetchDirections(from: LatLng, to: LatLng, mode: DirectionsMode | "AUTO", departureTime?: string) {
  const key = `rf:dir:${r5(from)}>${r5(to)}:${mode}:${mode === "TRANSIT" ? (departureTime ?? "now").slice(0, 13) : ""}`;
  const stored = storageGet<DirectionsRoute | null>(key);
  if (stored !== undefined && mode !== "TRANSIT") return Promise.resolve(stored);
  if (!memo.has(key)) {
    memo.set(
      key,
      post<{ route: DirectionsRoute | null }>({ from, to, mode, departureTime })
        .then((d) => {
          storageSet(key, d.route);
          return d.route;
        })
        .catch((e) => {
          memo.delete(key);
          throw e;
        })
    );
  }
  return memo.get(key) as Promise<DirectionsRoute | null>;
}

export function fetchLegs(points: LatLng[]) {
  const key = `rf:legs:${points.map(r5).join("|")}`;
  const stored = storageGet<(DirectionsRoute | null)[]>(key);
  if (stored) return Promise.resolve(stored);
  if (!memo.has(key)) {
    memo.set(
      key,
      post<{ legs: (DirectionsRoute | null)[] }>({ points })
        .then((d) => {
          storageSet(key, d.legs);
          return d.legs;
        })
        .catch((e) => {
          memo.delete(key);
          throw e;
        })
    );
  }
  return memo.get(key) as Promise<(DirectionsRoute | null)[]>;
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
