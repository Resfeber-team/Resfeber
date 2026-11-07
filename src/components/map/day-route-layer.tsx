"use client";

import { useMemo } from "react";
import { MapPolyline } from "@/components/map/polyline";
import { useDayLegs, type Stop } from "@/hooks/use-route";

/** 선택한 날짜의 일정 순서대로 실제 이동 경로를 그린다 */
export function DayRouteLayer({ stops, color }: { stops: Stop[]; color: string }) {
  const { legs } = useDayLegs(stops, stops.length > 1);
  const paths = useMemo(() => (legs ?? []).map((l) => l.path), [legs]);
  if (!legs?.length) return null;
  return (
    <>
      {paths.map((path, i) => (
        <MapPolyline key={`c${i}`} path={path} color="#ffffff" weight={9} opacity={0.95} zIndex={5} />
      ))}
      {paths.map((path, i) => (
        <MapPolyline key={`l${i}`} path={path} color={color} weight={5} opacity={0.95} zIndex={6} />
      ))}
      {paths.map((path, i) => (
        <MapPolyline key={`f${i}`} path={path} color="#ffffff" weight={2} opacity={0.9} zIndex={7} flowing />
      ))}
    </>
  );
}
