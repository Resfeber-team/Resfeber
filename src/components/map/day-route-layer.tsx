"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useMemo } from "react";
import { MapPolyline } from "@/components/map/polyline";
import { useDayLegs, type Stop } from "@/hooks/use-route";
import { routeSegments, type RouteSegment } from "@/lib/route-segments";

/** 이동 수단별 선 모양: 도보는 점선, 대중교통은 노선색 굵은 선, 자동차는 일반 선, 추정은 옅은 점선 */
function Segment({ seg, color, k }: { seg: RouteSegment; color: string; k: string }) {
    if (seg.mode === "WALK")
        return (<>
          <MapPolyline key={`${k}c`} path={seg.path} color="#ffffff" weight={7} opacity={0.75} zIndex={5}/>
          <MapPolyline key={`${k}l`} path={seg.path} color={color} weight={4} opacity={0.95} zIndex={6} dashed/>
        </>);
    if (seg.mode === "ESTIMATE")
        return <MapPolyline key={`${k}l`} path={seg.path} color={color} weight={3} opacity={0.55} zIndex={4} dashed geodesic/>;
    const line = seg.mode === "TRANSIT" ? (seg.lineColor ?? color) : color;
    return (<>
      <MapPolyline key={`${k}c`} path={seg.path} color="#ffffff" weight={seg.mode === "TRANSIT" ? 10 : 8} opacity={0.95} zIndex={5}/>
      <MapPolyline key={`${k}l`} path={seg.path} color={line} weight={seg.mode === "TRANSIT" ? 6 : 4.5} opacity={seg.mode === "TRANSIT" ? 0.95 : 0.8} zIndex={6}/>
      {seg.mode === "TRANSIT" && <MapPolyline key={`${k}f`} path={seg.path} color="#ffffff" weight={2} opacity={0.85} zIndex={7} flowing/>}
    </>);
}

/** 선택한 날짜의 일정 순서대로 실제 이동 경로를 수단별로 그린다 */
export function DayRouteLayer({ stops, color }: {
    stops: Stop[];
    color: string;
}) {
    const translateUI = useTranslation();
    const { legs } = useDayLegs(stops, stops.length > 1);
    const segments = useMemo(() => (legs ?? []).flatMap((l, i) => routeSegments(l.route, l.path).map((seg, j) => ({ seg, key: `${i}-${j}` }))), [legs]);
    if (!legs?.length)
        return null;
    return (<>
      {segments.map(({ seg, key }) => <Segment key={key} k={key} seg={seg} color={color}/>)}
      {legs.some((leg) => leg.route?.source === "transitous") && <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer" className="absolute bottom-24 left-2 z-10 rounded bg-white px-2 py-1 text-xs text-ink-muted">{translateUI("경로 데이터:")} Transitous · © OpenStreetMap</a>}
    </>);
}
