"use client";
import { useEffect, useMemo, useState } from "react";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { useTranslation } from "@/components/i18n/language-provider";
import { Bus, Car, Footprints, TrainFront } from "@/components/icons";
import { MapPolyline } from "@/components/map/polyline";
import type { RouteLeg } from "@/hooks/use-route";
import { formatDuration, type LatLng } from "@/lib/geo";
import { routeSegments, type RouteSegment } from "@/lib/route-segments";

type Tone = "normal" | "focus" | "faded";

const isBus = (seg: RouteSegment) => seg.step?.transit?.vehicle === "BUS";

/**
 * 수단별로 다르게 그린다.
 * - 도보: Day 색 점선
 * - 차량: Day 색 실선
 * - 전철·지하철: 노선 색 실선 + 흐르는 흰 선
 * - 버스: 노선 색 실선 (조금 가늘게)
 * - 경로를 아직 못 받은 구간: 옅은 점선
 * 대중교통은 실제 노선 색이라 도보 점선과 한눈에 구분되고, 배지 색과도 맞는다.
 * 강조 구간이 있으면 그 구간만 굵게, 나머지는 흐리게 그린다.
 */
function Segment({ seg, color, tone, arrows }: { seg: RouteSegment; color: string; tone: Tone; arrows: boolean }) {
    const z = tone === "focus" ? 10 : 0;
    const line = seg.mode === "TRANSIT" ? seg.lineColor ?? color : color;
    if (tone === "faded")
        return <MapPolyline path={seg.path} color={line} weight={3.5} opacity={0.28} zIndex={3} dashed={seg.mode !== "TRANSIT" && seg.mode !== "DRIVE"} geodesic={seg.mode === "ESTIMATE"}/>;
    const w = tone === "focus" ? 1.25 : 1;
    if (seg.mode === "WALK")
        return (<>
          <MapPolyline path={seg.path} color="#ffffff" weight={8 * w} opacity={0.8} zIndex={5 + z}/>
          <MapPolyline path={seg.path} color={color} weight={4.5 * w} opacity={1} zIndex={6 + z} dashed arrows={arrows}/>
        </>);
    if (seg.mode === "ESTIMATE")
        return <MapPolyline path={seg.path} color={color} weight={3 * w} opacity={tone === "focus" ? 0.85 : 0.55} zIndex={4 + z} dashed geodesic arrows={arrows}/>;
    const bus = isBus(seg);
    return (<>
      <MapPolyline path={seg.path} color="#ffffff" weight={(bus ? 8 : 9) * w} opacity={0.95} zIndex={5 + z}/>
      <MapPolyline path={seg.path} color={line} weight={(bus ? 4.5 : 5.5) * w} opacity={1} zIndex={6 + z} arrows={arrows}/>
      {seg.mode === "TRANSIT" && !bus && <MapPolyline path={seg.path} color="#ffffff" weight={2} opacity={0.85} zIndex={7 + z} flowing/>}
    </>);
}

/** 조각 경로에서 거리로 따져 가운데 지점 (점이 한쪽에 몰려 있어도 실제 중간) */
function middle(path: LatLng[]): LatLng {
    if (path.length < 2)
        return path[0];
    const dist = (a: LatLng, b: LatLng) => Math.hypot(b.lat - a.lat, (b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180));
    const parts = path.slice(1).map((p, i) => dist(path[i], p));
    let left = parts.reduce((sum, d) => sum + d, 0) / 2;
    for (let i = 0; i < parts.length; i++) {
        if (left <= parts[i] && parts[i] > 0) {
            const k = left / parts[i];
            return { lat: path[i].lat + (path[i + 1].lat - path[i].lat) * k, lng: path[i].lng + (path[i + 1].lng - path[i].lng) * k };
        }
        left -= parts[i];
    }
    return path[path.length - 1];
}

/** 조각 경로가 화면에서 차지하는 길이(px) */
function screenLength(path: LatLng[], zoom: number) {
    if (path.length < 2)
        return 0;
    const lat = (path[0].lat * Math.PI) / 180;
    let meters = 0;
    for (let i = 1; i < path.length; i++)
        meters += Math.hypot(path[i].lat - path[i - 1].lat, (path[i].lng - path[i - 1].lng) * Math.cos(lat)) * 111320;
    return meters / ((156543.03 * Math.cos(lat)) / 2 ** zoom);
}

/** 수단 배지 (구간 가운데): 전철·버스는 노선 색 알약에 노선명, 도보·차량은 걸리는 시간 */
function ModeBadge({ seg, color }: { seg: RouteSegment; color: string }) {
    const t = useTranslation();
    const step = seg.step;
    if (!step)
        return null;
    const transit = step.transit;
    const Icon = seg.mode === "WALK" ? Footprints : seg.mode === "DRIVE" ? Car : isBus(seg) ? Bus : TrainFront;
    const bg = transit ? transit.color ?? "#111827" : "#ffffff";
    const fg = transit ? transit.textColor ?? "#ffffff" : "#111827";
    const label = transit ? t(transit.line) : t(formatDuration(step.durationSec));
    return (<AdvancedMarker position={middle(seg.path)} zIndex={transit ? 420 : 410} clickable={false}>
      <div className="pointer-events-none flex -translate-y-1 items-center gap-1 rounded-full py-[3px] pl-[3px] pr-2 text-[11px] font-bold leading-none shadow-[0_4px_12px_-4px_rgba(15,18,34,0.45),0_0_0_1.5px_#fff]" style={{ backgroundColor: bg, color: fg }}>
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full" style={{ backgroundColor: transit ? "rgba(255,255,255,0.22)" : color }}>
          <Icon weight="fill" className="h-3 w-3" style={transit ? undefined : { color: "#070B18" }}/>
        </span>
        <span className="max-w-[120px] truncate">{label}</span>
      </div>
    </AdvancedMarker>);
}

/** 배지를 붙일 조각: 전철·버스는 모두, 차량은 2분 이상, 도보는 5분 이상 */
const badgeWorthy = (seg: RouteSegment) => !!seg.step && (seg.mode === "TRANSIT" || (seg.mode === "DRIVE" && seg.step.durationSec >= 120) || (seg.mode === "WALK" && seg.step.durationSec >= 300));

function useZoom() {
    const map = useMap();
    const [zoom, setZoom] = useState(12);
    useEffect(() => {
        if (!map)
            return;
        const update = () => setZoom(Math.round(map.getZoom() ?? 12));
        update();
        const l = map.addListener("zoom_changed", update);
        return () => l.remove();
    }, [map]);
    return zoom;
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
    const zoom = useZoom();
    const segments = useMemo(() => (legs ?? []).map((l) => routeSegments(l.route, l.path)), [legs]);
    if (!legs?.length)
        return null;
    const focused = focus?.length ? new Set(focus) : null;
    return (<>
      {segments.map((segs, i) => {
            const tone: Tone = !focused ? "normal" : focused.has(i) ? "focus" : "faded";
            // 화살표는 구간마다 가장 긴 조각 하나에만 붙여 방향만 알려 준다
            const longest = segs.reduce((best, s, j) => (s.path.length > segs[best].path.length ? j : best), 0);
            // 수단 배지는 강조한 구간이나 충분히 확대했을 때만 (멀리서 겹쳐 보이지 않게).
            // 화면에서 너무 짧은 조각은 배지가 장소 핀 위에 얹히므로 뺀다
            const badges = tone === "focus" || (tone === "normal" && zoom >= 14);
            return segs.map((seg, j) => (<SegmentWithBadge key={`${i}-${j}-${tone}`} seg={seg} color={color} tone={tone} arrows={tone !== "faded" && j === longest} badge={badges && badgeWorthy(seg) && screenLength(seg.path, zoom) >= 90}/>));
        })}
      {legs.some((leg) => leg.route?.source === "transitous") && <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer" className="absolute bottom-[calc(var(--nav-space)+4px)] left-3 z-10 rounded-sm bg-white/70 lg:bottom-[3px] lg:left-[72px] px-1 text-[9px] leading-[14px] text-ink-subtle">Transitous · © OpenStreetMap</a>}
    </>);
}

function SegmentWithBadge({ seg, color, tone, arrows, badge }: { seg: RouteSegment; color: string; tone: Tone; arrows: boolean; badge: boolean }) {
    return (<>
      <Segment seg={seg} color={color} tone={tone} arrows={arrows}/>
      {badge && <ModeBadge seg={seg} color={color}/>}
    </>);
}
