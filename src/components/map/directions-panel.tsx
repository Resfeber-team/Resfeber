"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { ArrowDownUp, Bus, Car, ChevronDown, ExternalLink, Footprints, Loader2, LocateFixed, MapPin, TrainFront, X } from "@/components/icons";
import { useLocationSharing } from "@/components/location/location-provider";
import { MapPolyline } from "@/components/map/polyline";
import { useTrip } from "@/components/trip/trip-provider";
import { Segmented } from "@/components/ui/input";
import { fetchDirections, type DirectionsMode, type DirectionsRoute } from "@/hooks/use-route";
import { formatMoney } from "@/lib/constants";
import { decodePolyline, formatDistance, formatDuration, type LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";

export type DirectionsTarget = { name: string; lat: number; lng: number; placeId?: string | null };
type Origin = { key: string; label: string; point: LatLng | null };

function useMyPosition() {
  const loc = useLocationSharing();
  const [pos, setPos] = useState<LatLng | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (loc?.myLocation) {
      setPos({ lat: loc.myLocation.lat, lng: loc.myLocation.lng });
      return;
    }
    if (!navigator.geolocation) return setError(true);
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setError(true),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, [loc?.myLocation]);
  return { pos, error };
}

const MODES: { value: DirectionsMode; label: string; icon: typeof TrainFront }[] = [
  { value: "TRANSIT", label: "대중교통", icon: TrainFront },
  { value: "WALK", label: "도보", icon: Footprints },
  { value: "DRIVE", label: "차량", icon: Car },
];

function googleUrl(origin: LatLng | null, t: DirectionsTarget, mode: DirectionsMode) {
  const params = new URLSearchParams({
    api: "1",
    destination: `${t.lat},${t.lng}`,
    travelmode: mode === "TRANSIT" ? "transit" : mode === "WALK" ? "walking" : "driving",
  });
  if (origin) params.set("origin", `${origin.lat},${origin.lng}`);
  if (t.placeId) params.set("destination_place_id", t.placeId);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

const time = (iso: string | null) => (iso ? format(new Date(iso), "a h:mm", { locale: ko }) : null);

export function DirectionsPanel({ target, onClose }: { target: DirectionsTarget; onClose: () => void }) {
  const map = useMap();
  const { markers } = useTrip();
  const { pos, error: posError } = useMyPosition();
  const hotel = markers.find((m) => m.category === "hotel");
  const origins: Origin[] = [
    { key: "me", label: "내 위치", point: pos },
    ...(hotel ? [{ key: "hotel", label: hotel.name, point: { lat: hotel.lat, lng: hotel.lng } }] : []),
  ];
  const [originKey, setOriginKey] = useState("me");
  const origin = origins.find((o) => o.key === originKey) ?? origins[0];
  const [mode, setMode] = useState<DirectionsMode>("TRANSIT");
  const [routes, setRoutes] = useState<Partial<Record<DirectionsMode, DirectionsRoute | null>>>({});
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // 내 위치를 못 얻으면 숙소를 출발지로
  useEffect(() => {
    if (posError && originKey === "me" && hotel) setOriginKey("hotel");
  }, [posError, originKey, hotel]);

  const from = origin?.point ?? null;
  const fromKey = from ? `${from.lat.toFixed(5)},${from.lng.toFixed(5)}` : null;

  useEffect(() => {
    if (!from) return;
    let alive = true;
    setLoading(true);
    setRoutes({});
    Promise.all(
      MODES.map((m) =>
        fetchDirections(from, target, m.value)
          .then((r) => [m.value, r] as const)
          .catch(() => [m.value, null] as const)
      )
    ).then((entries) => {
      if (!alive) return;
      const next = Object.fromEntries(entries) as Record<DirectionsMode, DirectionsRoute | null>;
      setRoutes(next);
      setLoading(false);
      // 대중교통이 없으면 가능한 수단으로 자동 전환
      if (!next.TRANSIT) setMode(next.WALK && next.WALK.durationSec < 40 * 60 ? "WALK" : next.DRIVE ? "DRIVE" : "WALK");
    });
    return () => {
      alive = false;
    };
  }, [fromKey, target.lat, target.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const route = routes[mode] ?? null;
  const full = useMemo(() => (route?.polyline ? decodePolyline(route.polyline) : []), [route]);
  const segments = useMemo(
    () =>
      (route?.steps ?? [])
        .filter((s) => s.polyline)
        .map((s) => ({ path: decodePolyline(s.polyline!), transit: s.transit, mode: s.mode })),
    [route]
  );

  useEffect(() => {
    if (!map || full.length < 2) return;
    const b = new google.maps.LatLngBounds();
    full.forEach((p) => b.extend(p));
    map.fitBounds(b, { top: 170, bottom: 300, left: 40, right: 40 });
  }, [map, full]);

  const transitLegs = (route?.steps ?? []).filter((s) => s.transit);

  return (
    <>
      {/* 지도 위 경로 */}
      {full.length > 1 && (
        <>
          <MapPolyline path={full} color="#ffffff" weight={10} opacity={1} zIndex={20} />
          <MapPolyline path={full} color={mode === "WALK" ? "#4F46E5" : mode === "DRIVE" ? "#3B82F6" : "#94A3B8"} weight={mode === "WALK" ? 5 : 6} zIndex={21} dashed={mode === "WALK"} flowing={mode === "WALK"} />
          {segments
            .filter((s) => s.transit)
            .map((s, i) => (
              <MapPolyline key={i} path={s.path} color={s.transit?.color ?? "#4F46E5"} weight={7} zIndex={22} />
            ))}
        </>
      )}
      {from && (
        <AdvancedMarker position={from} zIndex={30}>
          <span className="relative flex h-5 w-5 items-center justify-center">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary" />
            <span className="h-4 w-4 rounded-full border-[3px] border-white bg-primary shadow-md" />
          </span>
        </AdvancedMarker>
      )}
      <AdvancedMarker position={target} zIndex={31}>
        <div className="flex flex-col items-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-[0_8px_20px_-6px_rgba(255,107,74,0.8)] ring-[3px] ring-white">
            <MapPin weight="fill" className="h-5 w-5" />
          </span>
          <span className="-mt-1 h-2 w-2 rotate-45 bg-accent" />
        </div>
      </AdvancedMarker>

      {/* 상단 출발/도착 카드 */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
        className="fixed inset-x-0 top-0 z-30 mx-auto max-w-lg px-3 pt-safe"
      >
        <div className="mt-2 rounded-3xl bg-white p-3 shadow-float ring-1 ring-black/5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1 px-1">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-primary" />
              <span className="h-4 w-0.5 rounded bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {origins.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setOriginKey(o.key)}
                    className={cn(
                      "flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-colors",
                      o.key === originKey ? "bg-primary text-white" : "bg-fill text-ink-muted"
                    )}
                  >
                    {o.key === "me" && <LocateFixed className="h-3.5 w-3.5" />}
                    <span className="max-w-[140px] truncate">{o.label}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 truncate pl-1 text-[15px] font-bold">{target.name}</p>
            </div>
            <div className="flex flex-col gap-1">
              <button type="button" aria-label="길찾기 닫기" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-fill text-ink-muted">
                <X className="h-4 w-4" />
              </button>
              {origins.length > 1 && (
                <button
                  type="button"
                  aria-label="출발지 바꾸기"
                  onClick={() => setOriginKey((k) => origins[(origins.findIndex((o) => o.key === k) + 1) % origins.length].key)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-fill text-ink-muted"
                >
                  <ArrowDownUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <Segmented
            className="mt-3"
            size="sm"
            value={mode}
            onChange={setMode}
            options={MODES.map((m) => ({
              value: m.value,
              label: (
                <>
                  <m.icon weight={mode === m.value ? "fill" : "regular"} />
                  {routes[m.value] ? formatDuration(routes[m.value]!.durationSec) : m.label}
                </>
              ),
            }))}
          />
        </div>
      </motion.div>

      {/* 하단 경로 요약 · 단계 */}
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 36 }}
        className="fixed inset-x-0 bottom-nav-offset z-30 mx-auto max-w-lg px-3"
      >
        <div className="overflow-hidden rounded-3xl bg-white shadow-float ring-1 ring-black/5">
          <button type="button" onClick={() => setExpanded((e) => !e)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
            {loading || !from ? (
              <span className="flex flex-1 items-center gap-2 text-sm font-semibold text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                {from ? "경로를 찾고 있어요" : posError ? "위치 권한이 필요해요" : "현재 위치를 확인하는 중"}
              </span>
            ) : route ? (
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className="text-[26px] font-extrabold tracking-tight tabular">{formatDuration(route.durationSec)}</span>
                  <span className="text-sm font-semibold text-ink-muted">{formatDistance(route.distanceM)}</span>
                </p>
                <p className="truncate text-[13px] font-medium text-ink-muted">
                  {[
                    route.arrivalTime ? `${time(route.arrivalTime)} 도착` : `${format(new Date(Date.now() + route.durationSec * 1000), "a h:mm", { locale: ko })} 도착 예정`,
                    route.fare ? formatMoney(route.fare.amount, route.fare.currency) : null,
                    transitLegs.length > 1 ? `환승 ${transitLegs.length - 1}회` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {transitLegs.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {transitLegs.map((s, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold"
                        style={{ backgroundColor: s.transit?.color ?? "#4F46E5", color: s.transit?.textColor ?? "#fff" }}
                      >
                        {s.transit?.vehicle === "BUS" ? <Bus weight="fill" className="h-3 w-3" /> : <TrainFront weight="fill" className="h-3 w-3" />}
                        {s.transit?.line}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <span className="flex-1 text-sm font-semibold text-ink-muted">{mode === "TRANSIT" ? "지금은 운행 중인 대중교통 경로가 없어요." : "경로를 찾지 못했어요."}</span>
            )}
            <ChevronDown className={cn("h-5 w-5 shrink-0 text-ink-subtle transition-transform", expanded && "rotate-180")} />
          </button>

          {expanded && route && (
            <ol className="max-h-[42dvh] overflow-y-auto border-t border-border/70 px-4 py-3">
              {route.steps.map((s, i) => (
                <li key={i} className="relative flex gap-3 pb-4 last:pb-1">
                  <div className="flex w-7 flex-col items-center">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: s.transit?.color ?? (s.mode === "WALK" ? "#94A3B8" : "#3B82F6") }}
                    >
                      {s.transit ? (
                        s.transit.vehicle === "BUS" ? (
                          <Bus weight="fill" className="h-4 w-4" />
                        ) : (
                          <TrainFront weight="fill" className="h-4 w-4" />
                        )
                      ) : s.mode === "WALK" ? (
                        <Footprints weight="fill" className="h-4 w-4" />
                      ) : (
                        <Car weight="fill" className="h-4 w-4" />
                      )}
                    </span>
                    {i < route.steps.length - 1 && <span className="mt-1 w-[3px] flex-1 rounded-full" style={{ backgroundColor: s.transit?.color ?? "#E2E8F0" }} />}
                  </div>
                  <div className="min-w-0 flex-1 pt-0.5">
                    {s.transit ? (
                      <>
                        <p className="text-[14px] font-bold">
                          {s.transit.departureStop} 승차
                          {s.transit.departureTime && <span className="ml-1.5 font-semibold text-primary">{time(s.transit.departureTime)}</span>}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-ink-muted">
                          <span className="font-bold" style={{ color: s.transit.color ?? undefined }}>
                            {s.transit.line}
                          </span>
                          {s.transit.headsign && ` · ${s.transit.headsign} 방면`}
                          {s.transit.stopCount != null && ` · ${s.transit.stopCount}정거장`} · {formatDuration(s.durationSec)}
                        </p>
                        <p className="mt-1 text-[13px] font-semibold">{s.transit.arrivalStop} 하차</p>
                      </>
                    ) : (
                      <>
                        <p className="text-[14px] font-bold">{s.mode === "WALK" ? "걷기" : "이동"} {formatDuration(s.durationSec)}</p>
                        <p className="mt-0.5 text-[12.5px] text-ink-muted">
                          {formatDistance(s.distanceM)}
                          {s.instruction && ` · ${s.instruction}`}
                        </p>
                      </>
                    )}
                  </div>
                </li>
              ))}
              <li>
                <a href={googleUrl(from, target, mode)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-ink-muted">
                  <ExternalLink className="h-4 w-4" />
                  Google 지도 앱에서 열기
                </a>
              </li>
            </ol>
          )}
        </div>
      </motion.div>
    </>
  );
}
