"use client";
import { useMemo } from "react";
import { MapPolyline } from "@/components/map/polyline";
import { useDayLegs, type Stop } from "@/hooks/use-route";
import { routeSegments, type RouteSegment } from "@/lib/route-segments";

/** Day 색 한 줄로 잇고, 걸어야 하는 구간만 점선으로 구분한다. 추정 구간은 옅은 점선. */
function Segment({ seg, color, k }: { seg: RouteSegment; color: string; k: string }) {
    if (seg.mode === "WALK")
        return (<>
          <MapPolyline key={`${k}c`} path={seg.path} color="#ffffff" weight={8} opacity={0.8} zIndex={5}/>
          <MapPolyline key={`${k}l`} path={seg.path} color={color} weight={4.5} opacity={1} zIndex={6} dashed/>
        </>);
    if (seg.mode === "ESTIMATE")
        return <MapPolyline key={`${k}l`} path={seg.path} color={color} weight={3} opacity={0.55} zIndex={4} dashed geodesic/>;
    return (<>
      <MapPolyline key={`${k}c`} path={seg.path} color="#ffffff" weight={9} opacity={0.95} zIndex={5}/>
      <MapPolyline key={`${k}l`} path={seg.path} color={color} weight={5} opacity={0.95} zIndex={6}/>
      <MapPolyline key={`${k}f`} path={seg.path} color="#ffffff" weight={2} opacity={0.85} zIndex={7} flowing/>
    </>);
}

/** 선택한 날짜의 일정 순서대로 실제 이동 경로를 수단별로 그린다 */
export function DayRouteLayer({ stops, color }: {
    stops: Stop[];
    color: string;
}) {
    const { legs } = useDayLegs(stops, stops.length > 1);
    const segments = useMemo(() => (legs ?? []).flatMap((l, i) => routeSegments(l.route, l.path).map((seg, j) => ({ seg, key: `${i}-${j}` }))), [legs]);
    if (!legs?.length)
        return null;
    return (<>
      {segments.map(({ seg, key }) => <Segment key={key} k={key} seg={seg} color={color}/>)}
      {legs.some((leg) => leg.route?.source === "transitous") && <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer" className="absolute bottom-[calc(var(--nav-space)+4px)] left-[148px] z-10 rounded-sm bg-white/70 lg:bottom-[3px] lg:left-[72px] px-1 text-[9px] leading-[14px] text-ink-subtle">Transitous · © OpenStreetMap</a>}
    </>);
}
