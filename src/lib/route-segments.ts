import { decodePolyline, type LatLng } from "@/lib/geo";
import type { DirectionsRoute } from "@/lib/server/directions";

export type SegmentMode = "WALK" | "TRANSIT" | "DRIVE" | "ESTIMATE";
export type RouteSegment = { path: LatLng[]; mode: SegmentMode; lineColor: string | null };

/**
 * 한 구간 경로를 이동 수단별 조각으로 나눈다.
 * 단계별 폴리라인이 모두 있으면 단계 단위로, 없으면 전체 경로를 경로 수단으로, 경로가 없으면 추정 곡선으로 그린다.
 */
export function routeSegments(route: DirectionsRoute | null, fallback: LatLng[]): RouteSegment[] {
  if (!route) return [{ path: fallback, mode: "ESTIMATE", lineColor: null }];
  const steps = route.steps ?? [];
  if (steps.length && steps.every((s) => s.polyline)) {
    return steps.map((s) => ({ path: decodePolyline(s.polyline!), mode: s.mode, lineColor: s.transit?.color ?? null })).filter((s) => s.path.length > 1);
  }
  if (route.polyline) return [{ path: decodePolyline(route.polyline), mode: route.mode === "TRANSIT" ? "TRANSIT" : route.mode === "WALK" ? "WALK" : "DRIVE", lineColor: null }];
  return [{ path: fallback, mode: "ESTIMATE", lineColor: null }];
}
