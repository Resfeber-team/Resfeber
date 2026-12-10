import { decodePolyline, type LatLng } from "@/lib/geo";
import type { DirectionsRoute, DirectionsStep } from "@/lib/server/directions";

export type SegmentMode = "WALK" | "TRANSIT" | "DRIVE" | "ESTIMATE";
export type RouteSegment = { path: LatLng[]; mode: SegmentMode; lineColor: string | null; step: DirectionsStep | null };

const same = (a: LatLng, b: LatLng) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lng - b.lng) < 1e-6;

/**
 * 한 구간 경로를 이동 수단별 조각으로 나눈다.
 * - 단계마다 폴리라인이 있으면 단계 단위로 (도보·전철·버스·차량을 각각 다르게 그릴 수 있게)
 * - 환승 도보처럼 일부 단계에 선이 없으면 앞뒤 조각을 잇는 짧은 선으로 채운다
 * - 단계 선이 하나도 없으면 전체 경로를 경로 수단으로, 경로가 없으면 추정 곡선으로 그린다
 */
export function routeSegments(route: DirectionsRoute | null, fallback: LatLng[]): RouteSegment[] {
  if (!route) return [{ path: fallback, mode: "ESTIMATE", lineColor: null, step: null }];
  const steps = route.steps ?? [];
  if (steps.some((s) => s.polyline)) {
    const decoded = steps.map((s) => (s.polyline ? decodePolyline(s.polyline) : null));
    const start = fallback[0];
    const end = fallback[fallback.length - 1];
    const out: RouteSegment[] = [];
    steps.forEach((s, i) => {
      let path = decoded[i];
      if (!path || path.length < 2) {
        // 선이 없는 단계: 앞 조각 끝 → 다음 조각 시작
        const prev = [...decoded.slice(0, i)].reverse().find((p) => p && p.length);
        const next = decoded.slice(i + 1).find((p) => p && p.length);
        const a = prev ? prev[prev.length - 1] : start;
        const b = next ? next[0] : end;
        if (!a || !b || same(a, b)) return;
        path = [a, b];
      }
      out.push({ path, mode: s.mode, lineColor: s.transit?.color ?? null, step: s });
    });
    if (out.length) return out;
  }
  if (route.polyline) return [{ path: decodePolyline(route.polyline), mode: route.mode === "TRANSIT" ? "TRANSIT" : route.mode === "WALK" ? "WALK" : "DRIVE", lineColor: null, step: null }];
  return [{ path: fallback, mode: "ESTIMATE", lineColor: null, step: null }];
}
