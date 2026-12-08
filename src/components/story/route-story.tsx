"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AdvancedMarker, ColorScheme, Map, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { Bus, Car, Check, ChevronLeft, Clock, Footprints, Loader2, Pause, Play, Replay, TrainFront } from "@/components/icons";
import { MapPolyline } from "@/components/map/polyline";
import { routeSegments } from "@/lib/route-segments";
import { useTrip } from "@/components/trip/trip-provider";
import { useScheduleItems } from "@/hooks/use-trip-data";
import { useTripPhotos } from "@/hooks/use-trip-photos";
import { dayStops, fetchLegs, type Stop } from "@/hooks/use-route";
import type { DirectionsRoute } from "@/lib/server/directions";
import { formatDate, tripDays } from "@/lib/date";
import { GOOGLE_MAPS_MAP_ID } from "@/lib/env";
import { arcPath, cumulative, dayColor, decodePolyline, formatDuration, pointAt, type LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";
type TrackLeg = {
    dayIndex: number;
    color: string;
    from: Stop;
    to: Stop;
    path: LatLng[];
    acc: number[];
    dist: number;
    route: DirectionsRoute | null;
};
type Phase = "loading" | "intro" | "moving" | "dwell" | "done" | "empty";
const toMin = (t: string | null | undefined) => {
    if (!t)
        return null;
    const [h, m] = t.split(":").map(Number);
    return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};
const fmtClock = (min: number) => {
    const h = Math.floor(min / 60) % 24;
    const m = Math.round(min % 60);
    return `${String(h).padStart(2, "0")}:${String(m === 60 ? 0 : m).padStart(2, "0")}`;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function bearing(a: LatLng, b: LatLng) {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
    const x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
function lerpAngle(a: number, b: number, t: number) {
    const d = ((b - a + 540) % 360) - 180;
    return (a + d * t + 360) % 360;
}
/** 구간 경로 데이터 */
function useTrack(dayIdxs: number[], stopsByDay: Stop[][]) {
    const [track, setTrack] = useState<TrackLeg[] | null>(null);
    const signature = dayIdxs
        .map((i) => `${i}:` + (stopsByDay[i] ?? []).map((s) => `${s.item.id}@${s.marker.lat},${s.marker.lng}@${s.item.time ?? ""}@${s.marker.name}`).join(","))
        .join("|");
    useEffect(() => {
        let alive = true;
        setTrack(null);
        Promise.all(dayIdxs.map(async (di) => {
            const stops = stopsByDay[di] ?? [];
            if (stops.length < 2)
                return [] as TrackLeg[];
            const routes = await fetchLegs(stops.map((s) => ({ lat: s.marker.lat, lng: s.marker.lng }))).catch(() => [] as (DirectionsRoute | null)[]);
            return stops.slice(1).map((to, i) => {
                const route = routes[i] ?? null;
                const path = route?.polyline ? decodePolyline(route.polyline) : arcPath(stops[i].marker, to.marker, 48);
                const acc = cumulative(path);
                return { dayIndex: di, color: dayColor(di), from: stops[i], to, path, acc, dist: acc[acc.length - 1] || 1, route };
            });
        })).then((res) => alive && setTrack(res.flat()));
        return () => {
            alive = false;
        };
    }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
    return track;
}
/** 이동 중인 구간을 그리는 명령형 레이어 (프레임마다 React 렌더링을 피하기 위함) */
function useLiveTrail(color: string) {
    const map = useMap();
    const markerLib = useMapsLibrary("marker");
    const lines = useRef<google.maps.Polyline[]>([]);
    const head = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
    const headDot = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        if (!map || !markerLib)
            return;
        const layers = [
            { w: 18, o: 0.12 },
            { w: 10, o: 0.28 },
            { w: 5, o: 0.95 },
            { w: 1.6, o: 0.85, core: true },
        ];
        lines.current = layers.map((l, i) => new google.maps.Polyline({
            map,
            clickable: false,
            zIndex: 40 + i,
            strokeWeight: l.w,
            strokeOpacity: l.o,
            strokeColor: l.core ? "#ffffff" : color,
            path: [],
        }));
        const el = document.createElement("div");
        el.className = "rf-comet";
        el.innerHTML = `<span class="rf-comet-glow"></span><span class="rf-comet-core"></span>`;
        el.style.setProperty("--c", color);
        headDot.current = el;
        head.current = new markerLib.AdvancedMarkerElement({ map, content: el, zIndex: 9999 });
        return () => {
            lines.current.forEach((l) => l.setMap(null));
            lines.current = [];
            if (head.current)
                head.current.map = null;
            head.current = null;
        };
    }, [map, markerLib]); // eslint-disable-line react-hooks/exhaustive-deps
    const setColor = useCallback((c: string) => {
        lines.current.forEach((l, i) => i < 3 && l.setOptions({ strokeColor: c }));
        headDot.current?.style.setProperty("--c", c);
    }, []);
    const setPath = useCallback((path: LatLng[]) => {
        lines.current.forEach((l) => l.setPath(path));
    }, []);
    const setHead = useCallback((p: LatLng | null) => {
        if (head.current)
            head.current.position = p;
    }, []);
    return { setColor, setPath, setHead, map };
}
function ModeIcon({ route, className }: {
    route: DirectionsRoute | null;
    className?: string;
}) {
    if (!route)
        return <Footprints weight="fill" className={className}/>;
    if (route.mode === "WALK")
        return <Footprints weight="fill" className={className}/>;
    if (route.mode === "DRIVE")
        return <Car weight="fill" className={className}/>;
    return route.steps.some((s) => s.transit?.vehicle === "BUS") ? <Bus weight="fill" className={className}/> : <TrainFront weight="fill" className={className}/>;
}
function legLabel(route: DirectionsRoute | null) {
    if (!route)
        return "이동";
    const lines = route.steps.filter((s) => s.transit).map((s) => s.transit!.line);
    const mode = route.mode === "WALK" ? "도보" : route.mode === "DRIVE" ? "차량" : "대중교통";
    return `${mode} ${formatDuration(route.durationSec)}${lines.length ? ` · ${lines.slice(0, 2).join(" → ")}` : ""}`;
}
export function RouteStory({ initialScope }: {
    initialScope: string | null;
}) {
    const translateUI = useTranslation();
    const router = useRouter();
    const { trip, markers } = useTrip();
    const { data: items } = useScheduleItems(trip.id);
    const { photos } = useTripPhotos(trip.id);
    const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);
    const stopsByDay = useMemo(() => days.map((d) => dayStops(items, markers, d)), [days, items, markers]);
    const playable = days.map((_, i) => i).filter((i) => stopsByDay[i].length > 1);
    const [scope, setScope] = useState<string>(() => initialScope ?? days[0]);
    const dayIdxs = useMemo(() => (scope === "all" ? playable : [days.indexOf(scope)].filter((i) => i >= 0)), [scope, playable.join(","), days]); // eslint-disable-line react-hooks/exhaustive-deps
    const track = useTrack(dayIdxs, stopsByDay);
    const [phase, setPhase] = useState<Phase>("loading");
    const [legIndex, setLegIndex] = useState(0);
    const [playing, setPlaying] = useState(true);
    const [speed, setSpeed] = useState<1 | 2>(1);
    const firstColor = track?.[0]?.color ?? dayColor(Math.max(0, dayIdxs[0] ?? 0));
    const trail = useLiveTrail(firstColor);
    const map = trail.map;
    const remainRef = useRef<HTMLSpanElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    const knobRef = useRef<HTMLDivElement>(null);
    const clockRef = useRef<HTMLSpanElement>(null);
    const totalRef = useRef<HTMLSpanElement>(null);
    const percentRef = useRef<HTMLSpanElement>(null);
    const state = useRef({
        leg: 0,
        d: 0,
        phase: "loading" as Phase,
        dwellUntil: 0,
        last: 0,
        heading: 0,
        zoom: 14,
        tilt: 0,
        cam: null as LatLng | null,
        playing: true,
        speed: 1,
    });
    state.current.playing = playing;
    state.current.speed = speed;
    const totalDist = useMemo(() => (track ?? []).reduce((s, l) => s + l.dist, 0), [track]);
    const doneDist = useMemo(() => (track ?? []).slice(0, legIndex).reduce((s, l) => s + l.dist, 0), [track, legIndex]);
    const go = useCallback((p: Phase) => {
        state.current.phase = p;
        setPhase(p);
    }, []);
    // 경로가 준비되면 전체를 보여준 뒤 시작
    useEffect(() => {
        if (!track) {
            go("loading");
            return;
        }
        if (track.length === 0) {
            go("empty");
            return;
        }
        state.current.leg = 0;
        state.current.d = 0;
        setLegIndex(0);
        trail.setPath([]);
        trail.setHead(track[0].path[0]);
        trail.setColor(track[0].color);
        if (map) {
            const b = new google.maps.LatLngBounds();
            track.forEach((l) => l.path.forEach((p) => b.extend(p)));
            map.fitBounds(b, { top: 150, bottom: 300, left: 40, right: 40 });
        }
        go("intro");
        const t = setTimeout(() => {
            // 현재 카메라에서 출발지로 부드럽게 다가가도록 시작값만 맞춘다
            const c = map?.getCenter();
            state.current.cam = c ? { lat: c.lat(), lng: c.lng() } : track[0].path[0];
            state.current.zoom = map?.getZoom() ?? 13;
            state.current.tilt = 0;
            state.current.heading = 0;
            go("moving");
        }, 1600);
        return () => clearTimeout(t);
    }, [track, map]); // eslint-disable-line react-hooks/exhaustive-deps
    // 애니메이션 루프
    useEffect(() => {
        if (!track || track.length === 0)
            return;
        let frame = 0;
        const tick = (now: number) => {
            const s = state.current;
            const dt = s.last ? Math.min(64, now - s.last) : 16;
            s.last = now;
            const leg = track[s.leg];
            if (leg && s.playing) {
                if (s.phase === "moving") {
                    // 구간 길이에 비례하되 너무 길거나 짧지 않게
                    const duration = Math.min(7000, Math.max(2600, 1800 + (leg.dist / 1000) * 700)) / s.speed;
                    const raw = s.d / leg.dist + dt / duration;
                    s.d = Math.min(leg.dist, raw * leg.dist);
                    const t = ease(Math.min(1, raw));
                    const along = t * leg.dist;
                    const { point, index } = pointAt(leg.path, leg.acc, along);
                    trail.setPath([...leg.path.slice(0, index + 1), point]);
                    trail.setHead(point);
                    const ahead = pointAt(leg.path, leg.acc, Math.min(leg.dist, along + 120)).point;
                    const targetHeading = bearing(point, ahead);
                    s.heading = lerpAngle(s.heading, targetHeading, 0.04);
                    const targetZoom = Math.max(12.2, Math.min(16.2, 16.4 - Math.log2(Math.max(400, leg.dist) / 500)));
                    s.zoom = lerp(s.zoom, targetZoom, 0.035);
                    s.tilt = lerp(s.tilt, 50, 0.03);
                    s.cam = s.cam ? { lat: lerp(s.cam.lat, point.lat, 0.14), lng: lerp(s.cam.lng, point.lng, 0.14) } : point;
                    map?.moveCamera({ center: s.cam, zoom: s.zoom, heading: s.heading, tilt: s.tilt });
                    const remain = Math.max(0, leg.dist - along);
                    if (remainRef.current)
                        remainRef.current.textContent = remain >= 1000 ? (remain / 1000).toFixed(1) : String(Math.round(remain));
                    const unit = remainRef.current?.nextElementSibling as HTMLElement | null;
                    if (unit)
                        unit.textContent = remain >= 1000 ? "km 남음" : "m 남음";
                    if (barRef.current)
                        barRef.current.style.width = `${t * 100}%`;
                    if (knobRef.current)
                        knobRef.current.style.left = `${t * 100}%`;
                    const a = toMin(leg.from.item.time);
                    const b = toMin(leg.to.item.time);
                    if (clockRef.current)
                        clockRef.current.textContent = a != null && b != null && b > a ? fmtClock(lerp(a, b, t)) : a != null ? fmtClock(a + ((leg.route?.durationSec ?? 0) / 60) * t) : "--:--";
                    if (totalRef.current) {
                        const done = track.slice(0, s.leg).reduce((x, l) => x + l.dist, 0) + along;
                        totalRef.current.textContent = (done / 1000).toFixed(1);
                        if (percentRef.current)
                            percentRef.current.textContent = `${Math.round((done / Math.max(1, track.reduce((x, l) => x + l.dist, 0))) * 100)}%`;
                    }
                    if (raw >= 1) {
                        s.dwellUntil = now + 1700 / s.speed;
                        go("dwell");
                    }
                }
                else if (s.phase === "dwell" && now >= s.dwellUntil) {
                    if (s.leg >= track.length - 1) {
                        go("done");
                    }
                    else {
                        s.leg += 1;
                        s.d = 0;
                        setLegIndex(s.leg);
                        trail.setPath([]);
                        trail.setColor(track[s.leg].color);
                        go("moving");
                    }
                }
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [track, map, trail, go]);
    const replay = () => {
        if (!track?.length)
            return;
        state.current.leg = 0;
        state.current.d = 0;
        setLegIndex(0);
        trail.setPath([]);
        trail.setColor(track[0].color);
        setPlaying(true);
        state.current.cam = track[0].path[0];
        go("moving");
    };
    const leg = track?.[legIndex] ?? null;
    const scopeLabel = scope === "all" ? "전체 여정" : `Day ${days.indexOf(scope) + 1} · ${formatDate(scope, "M.d (EEE)")}`;
    const visitedUntil = phase === "done" ? Infinity : phase === "dwell" ? legIndex + 1 : legIndex;
    // 지나온 구간과 남은 구간
    const pastLegs = (track ?? []).slice(0, phase === "done" || phase === "dwell" ? legIndex + 1 : legIndex);
    const futureLegs = (track ?? []).slice(legIndex + 1);
    const allStops: (Stop & {
        dayIndex: number;
        color: string;
        seq: number;
    })[] = [];
    (track ?? []).forEach((l, i) => {
        if (i === 0 || track![i - 1].dayIndex !== l.dayIndex)
            allStops.push({ ...l.from, dayIndex: l.dayIndex, color: l.color, seq: allStops.length });
        allStops.push({ ...l.to, dayIndex: l.dayIndex, color: l.color, seq: allStops.length });
    });
    const currentStopSeq = (() => {
        let seq = 0;
        (track ?? []).forEach((l, i) => {
            if (i > legIndex)
                return;
            if (i === 0 || track![i - 1].dayIndex !== l.dayIndex)
                seq += 1;
            if (i < legIndex)
                seq += 1;
        });
        return seq + (phase === "dwell" || phase === "done" ? 1 : 0);
    })();
    return (<div className="relative h-dvh w-full overflow-hidden bg-night text-white">
      <Map mapId={GOOGLE_MAPS_MAP_ID} colorScheme={ColorScheme.DARK} defaultCenter={trip.dest_lat != null && trip.dest_lng != null ? { lat: trip.dest_lat, lng: trip.dest_lng } : { lat: 35.68, lng: 139.76 }} defaultZoom={12} gestureHandling="greedy" disableDefaultUI clickableIcons={false} className="h-full w-full" onDragstart={() => setPlaying(false)}>
        {futureLegs.flatMap((l, i) => routeSegments(l.route, l.path).map((seg, j) => (<MapPolyline key={`f${i}-${j}`} path={seg.path} color={seg.mode === "TRANSIT" ? (seg.lineColor ?? l.color) : l.color} weight={seg.mode === "TRANSIT" ? 4 : 3} opacity={seg.mode === "WALK" || seg.mode === "ESTIMATE" ? 0.35 : 0.3} zIndex={2} dashed={seg.mode === "WALK" || seg.mode === "ESTIMATE"}/>)))}
        {translateUI(pastLegs.map((l, i) => (<PastGlow key={`p${i}`} path={l.path} color={l.color}/>)))}
        {translateUI(allStops.map((s) => {
            const visited = s.seq < currentStopSeq || !Number.isFinite(visitedUntil);
            const isNext = leg && s.marker.id === leg.to.marker.id && s.dayIndex === leg.dayIndex && phase !== "done";
            return (<AdvancedMarker key={`${s.dayIndex}-${s.seq}`} position={{ lat: s.marker.lat, lng: s.marker.lng }} zIndex={isNext ? 900 : 100}>
              <div className={cn("rf-stop", visited && "rf-stop--visited", isNext && "rf-stop--next")} style={{ ["--c" as string]: s.color }}>
                <span>{translateUI(s.order)}</span>
              </div>
            </AdvancedMarker>);
        }))}
      </Map>

      {track?.some((item) => item.route?.source === "transitous") && <a href="https://transitous.org/sources/" target="_blank" rel="noreferrer" className="absolute bottom-28 left-2 z-20 rounded bg-night/80 px-2 py-1 text-xs text-white">{translateUI("경로 데이터:")} Transitous · © OpenStreetMap</a>}

      {/* 상단 HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-night/90 via-night/40 to-transparent px-4 pb-10 pt-safe">
        <div className="pointer-events-auto mt-2 flex items-center gap-2">
          <button type="button" aria-label={translateUI("뒤로")} onClick={() => router.back()} className="glass-dark press flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/10">
            <ChevronLeft className="h-5 w-5"/>
          </button>
          <div className="glass-dark flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 ring-1 ring-white/10">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_10px_currentColor]" style={{ backgroundColor: firstColor, color: firstColor }}/>
            <span className="truncate text-[14px] font-bold">{translateUI(scopeLabel)}</span>
          </div>
          <div className="glass-dark flex h-11 items-center gap-1 rounded-full px-4 text-[14px] font-extrabold ring-1 ring-white/10 tabular">
            <span ref={totalRef}>0.0</span>
            <span className="text-white/50">/ {translateUI((totalDist / 1000).toFixed(1))}km</span>
          </div>
        </div>
        <div className="no-scrollbar pointer-events-auto -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {translateUI(days.map((d, i) => {
            const ok = stopsByDay[i].length > 1;
            const active = scope === d;
            return (<button key={d} type="button" disabled={!ok} onClick={() => setScope(d)} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition-all", active ? "bg-white text-night" : "glass-dark text-white/80 ring-1 ring-white/10", !ok && "opacity-30")}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: dayColor(i) }}/>
                Day {translateUI(i + 1)}
              </button>);
        }))}
          {translateUI(playable.length > 1 && (<button type="button" onClick={() => setScope("all")} className={cn("flex h-8 shrink-0 items-center rounded-full px-3 text-[12.5px] font-bold", scope === "all" ? "bg-white text-night" : "glass-dark text-white/80 ring-1 ring-white/10")}>{translateUI("전체 여정")}</button>))}
        </div>
      </div>

      {/* 하단 카드 */}
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-night via-night/70 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-16">
        <AnimatePresence mode="wait">
          {translateUI(phase === "loading" && (<motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="glass-dark flex items-center gap-3 rounded-3xl p-5 ring-1 ring-white/10">
              <Loader2 className="h-5 w-5 animate-spin text-white/70"/>
              <span className="text-sm font-semibold text-white/80">{translateUI("이동 경로를 그리는 중이에요")}</span>
            </motion.div>))}
          {translateUI(phase === "empty" && (<motion.div key="empty" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-dark rounded-3xl p-5 ring-1 ring-white/10">
              <p className="text-[17px] font-bold">{translateUI("재생할 루트가 없어요")}</p>
              <p className="mt-1 text-sm text-white/60">{translateUI("이 날 일정에 장소를 2곳 이상 연결하면 시간대별 이동을 재생할 수 있어요.")}</p>
              <Link href={`/trips/${trip.id}/schedule`} className="mt-4 inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-night">{translateUI("일정 채우러 가기")}</Link>
            </motion.div>))}
          {leg && (phase === "intro" || phase === "moving" || phase === "dwell") && (<motion.div key={`leg-${legIndex}-${phase === "dwell" ? "a" : "m"}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ type: "spring", stiffness: 420, damping: 36 }} className="glass-dark rounded-[28px] p-5 ring-1 ring-white/10">
              <div className="flex items-center gap-2">
                <span className="flex h-7 min-w-[28px] items-center justify-center rounded-full px-2 text-[13px] font-extrabold text-night" style={{ backgroundColor: leg.color, boxShadow: `0 0 16px ${leg.color}` }}>
                  {translateUI(phase === "dwell" ? <Check className="h-4 w-4"/> : leg.to.order)}
                </span>
                <span className="text-[13px] font-bold text-white/60">{translateUI(phase === "dwell" ? "도착" : "다음 목적지")}</span>
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-bold tabular">
                  <Clock className="h-3.5 w-3.5 text-white/60"/>
                  <span ref={clockRef}>{translateUI(leg.from.item.time?.slice(0, 5) ?? "--:--")}</span>
                </span>
              </div>
              <p className="mt-2 truncate text-[26px] font-extrabold leading-tight tracking-tight">{leg.to.marker.name}</p>
              {phase !== "dwell" ? (<>
                  <p className="mt-1 flex items-baseline gap-1.5">
                    <span ref={remainRef} className="text-[44px] font-extrabold leading-none tracking-tight tabular" style={{ textShadow: `0 0 24px ${leg.color}66` }}>
                      {translateUI((leg.dist / 1000).toFixed(1))}
                    </span>
                    <span className="text-[15px] font-bold text-white/60">{translateUI("km 남음")}</span>
                  </p>
                  <div className="relative mt-4 h-1.5 rounded-full bg-white/10">
                    <div ref={barRef} className="h-full rounded-full" style={{ width: 0, background: `linear-gradient(90deg, ${leg.color}55, ${leg.color})` }}/>
                    <div ref={knobRef} className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: 0, backgroundColor: leg.color, boxShadow: `0 0 14px ${leg.color}` }}/>
                  </div>
                  <div className="mt-2 flex justify-between gap-4 text-[12px] font-semibold text-white/55">
                    <span className="truncate">{leg.from.marker.name}</span>
                    <span className="truncate text-right">{leg.to.marker.name}</span>
                  </div>
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12.5px] font-semibold text-white/80">
                    <ModeIcon route={leg.route} className="h-4 w-4"/>
                    {translateUI(legLabel(leg.route))}
                  </p>
                </>) : (<>
                  <p className="mt-1.5 text-sm font-semibold text-white/60">
                    {translateUI(leg.to.item.time ? `${leg.to.item.time.slice(0, 5)} 일정` : "일정")} · {translateUI(Math.min(currentStopSeq, allStops.length))} / {translateUI(allStops.length)}{translateUI("번째 장소")}</p>
                  {translateUI((() => {
                    const here = photos.filter((p) => p.marker_id === leg.to.marker.id && p.thumbUrl).slice(0, 4);
                    if (!here.length)
                        return null;
                    return (<div className="mt-3 flex gap-2">
                        {translateUI(here.map((p, i) => (<motion.img key={p.id} src={p.thumbUrl!} alt="" initial={{ opacity: 0, y: 10, rotate: i % 2 ? 4 : -4, scale: 0.8 }} animate={{ opacity: 1, y: 0, rotate: i % 2 ? 2 : -2, scale: 1 }} transition={{ delay: 0.08 * i, type: "spring", stiffness: 400, damping: 22 }} className="h-16 w-16 rounded-xl object-cover ring-2 ring-white/80"/>)))}
                      </div>);
                })())}
                </>)}
            </motion.div>)}
          {translateUI(phase === "done" && track && (<motion.div key="done" initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="glass-dark rounded-[28px] p-5 ring-1 ring-white/10">
              <p className="text-[13px] font-bold text-white/60">{translateUI(scopeLabel)}{translateUI(" 완주")}</p>
              <p className="mt-1 text-[26px] font-extrabold tracking-tight">
                {translateUI(allStops.length)}{translateUI("곳 · ")}{translateUI((totalDist / 1000).toFixed(1))}km
              </p>
              <p className="mt-1 text-sm font-semibold text-white/60">{translateUI("예상 이동")}{translateUI(formatDuration(track.reduce((s, l) => s + (l.route?.durationSec ?? 0), 0)))}
              </p>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={replay} className="press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-bold text-night">
                  <Replay className="h-4 w-4"/>{translateUI("다시 보기")}</button>
                {translateUI(scope !== "all" && playable.indexOf(days.indexOf(scope)) < playable.length - 1 && (<button type="button" onClick={() => setScope(days[playable[playable.indexOf(days.indexOf(scope)) + 1]])} className="press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white/10 text-[15px] font-bold ring-1 ring-white/15">{translateUI("다음 날")}</button>))}
              </div>
            </motion.div>))}
        </AnimatePresence>

        {translateUI((phase === "moving" || phase === "dwell" || phase === "intro") && (<div className="mt-3 flex items-center justify-between">
            <p className="text-[12px] font-semibold text-white/45 tabular">
              <span ref={percentRef}>{translateUI(track ? `${Math.round((doneDist / Math.max(1, totalDist)) * 100)}%` : "")}</span>
              {translateUI(track ? ` · ${legIndex + 1}/${track.length} 구간` : "")}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" aria-label={translateUI("배속")} onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} className="glass-dark flex h-11 min-w-[44px] items-center justify-center rounded-full px-3 text-[13px] font-extrabold ring-1 ring-white/10">
                {translateUI(speed)}x
              </button>
              <button type="button" aria-label={translateUI("처음부터")} onClick={replay} className="glass-dark press flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-white/10">
                <Replay className="h-[18px] w-[18px]"/>
              </button>
              <button type="button" aria-label={translateUI(playing ? "일시정지" : "재생")} onClick={() => setPlaying((p) => !p)} className="press flex h-12 w-12 items-center justify-center rounded-full bg-white text-night shadow-[0_0_24px_rgba(255,255,255,0.35)]">
                {translateUI(playing ? <Pause className="h-5 w-5"/> : <Play className="h-5 w-5"/>)}
              </button>
            </div>
          </div>))}
      </div>
    </div>);
}
function PastGlow({ path, color }: {
    path: LatLng[];
    color: string;
}) {
    return (<>
      <MapPolyline path={path} color={color} weight={14} opacity={0.1} zIndex={10}/>
      <MapPolyline path={path} color={color} weight={7} opacity={0.3} zIndex={11}/>
      <MapPolyline path={path} color={color} weight={3.5} opacity={0.95} zIndex={12}/>
      <MapPolyline path={path} color="#ffffff" weight={1.2} opacity={0.55} zIndex={13}/>
    </>);
}
