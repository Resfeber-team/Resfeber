"use client";
import { useMemo } from "react";
import { MapPolyline } from "@/components/map/polyline";
import type { RouteLeg } from "@/hooks/use-route";
import { routeSegments, type RouteSegment } from "@/lib/route-segments";

type Tone = "normal" | "focus" | "faded";

/**
 * Day 색 한 줄로 잇고, 걸어야 하는 구간만 점선으로 구분한다. 추정 구간은 옅은 점선.
 * 강조 구간이 있으면 그 구간만 굵게, 나머지는 흐리게 그려 이동 순서가 겹쳐 보이지 않게 한다.
 */
function Segment({ seg, color, tone, arrows }: { seg: RouteSegment; color: string; tone: Tone; arrows: boolean }) {
    const z = tone === "focus" ? 10 : 0;
    if (tone === "faded")
        return <MapPolyline path={seg.path} color={color} weight={3.5} opacity={0.28} zIndex={3} dashed={seg.mode !== "TRANSIT" && seg.mode !== "DRIVE"} geodesic={seg.mode === "ESTIMATE"}/>;
    const w = tone === "focus" ? 1.25 : 1;
    if (seg.mode === "WALK")
        return (<>
          <MapPolyline path={seg.path} color="#ffffff" weight={8 * w} opacity={0.8} zIndex={5 + z}/>
          <MapPolyline path={seg.path} color={color} weight={4.5 * w} opacity={1} zIndex={6 + z} dashed arrows={arrows}/>
        </>);
    if (seg.mode === "ESTIMATE")
        return <MapPolyline path={seg.path} color={color} weight={3 * w} opacity={tone === "focus" ? 0.85 : 0.55} zIndex={4 + z} dashed geodesic arrows={arrows}/>;
    return (<>
      <MapPolyline path={seg.path} color="#ffffff" weight={9 * w} opacity={0.95} zIndex={5 + z}/>
      <MapPolyline path={seg.path} color={color} weight={5 * w} opacity={0.95} zIndex={6 + z} arrows={arrows}/>
      <MapPolyline path={seg.path} color="#ffffff" weight={2} opacity={0.85} zIndex={7 + z} flowing/>
    </>);
}

/**
 * 선택한 날짜의 일정 순서대로 실제 이동 경로를 수단별로 그린다.
 * focus: 강조할 구간 번호들 (null이면 전체를 같은 굵기로)
 */
export function DayRouteLayer({ legs, color, focus }: {
    legs: RouteLeg[] | null;
    color: string;
    focus: number[] | null;
}) {
    const segments = useMemo(() => (legs ?? []).map((l) => routeSegments(l.route, l.path)), [legs]);
    if (!legs?.length)
        return null;
    const focused = focus?.length ? new Set(focus) : null;
    return (<>
      {segments.map((segs, i) => {
            const tone: Tone = !focused ? "normal" : focused.has(i) ? "focus" : "faded";
            // 화살표는 구간마다 가장 긴 조각 하나에만 붙여 방향만 알려 준다
            const longest = segs.reduce((best, s, j) => (s.path.length > segs[best].path.length ? j : best), 0);
            return segs.map((seg, j) => <Segment key={`${i}-${j}-${tone}`} seg={seg} color={color} tone={tone} arrows={tone !== "faded" && j === longest}/>);
        })}
      {legs.some((leg) => leg.route?.source === "transitous") && <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer" className="absolute bottom-[calc(var(--nav-space)+4px)] left-3 z-10 rounded-sm bg-white/70 lg:bottom-[3px] lg:left-[72px] px-1 text-[9px] leading-[14px] text-ink-subtle">Transitous · © OpenStreetMap</a>}
    </>);
}
