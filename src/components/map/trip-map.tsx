"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AdvancedMarker, APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { ChevronLeft, LocateFixed, Play, Plus, Search } from "@/components/icons";
import { useTrip } from "@/components/trip/trip-provider";
import { AddPlaceSheet, type AddPlacePreset } from "@/components/map/add-place-sheet";
import { DateFilter } from "@/components/map/date-filter";
import { DayRouteLayer } from "@/components/map/day-route-layer";
import { DirectionsPanel, type DirectionsTarget } from "@/components/map/directions-panel";
import { MarkerPin, ResultPin } from "@/components/map/marker-pin";
import { MarkerSheet } from "@/components/map/marker-sheet";
import { PlaceResults } from "@/components/map/place-results";
import { PlaceSearch, type FoundPlace } from "@/components/map/place-search";
import { useScheduleItems } from "@/hooks/use-trip-data";
import { dayStops } from "@/hooks/use-route";
import { tripDays } from "@/lib/date";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID } from "@/lib/env";
import { dayColor } from "@/lib/geo";
import { guessCategory } from "@/lib/place-category";
import type { Marker } from "@/types/db";

const DEFAULT_CENTER = { lat: 35.681236, lng: 139.767125 };

function FitToMarkers({ markers, trigger }: { markers: Marker[]; trigger: string }) {
  const map = useMap();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!map || markers.length === 0 || done.current === trigger) return;
    done.current = trigger;
    if (markers.length === 1) {
      map.panTo({ lat: markers[0].lat, lng: markers[0].lng });
      map.setZoom(15);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    markers.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
    map.fitBounds(bounds, { top: 170, bottom: 160, left: 48, right: 48 });
  }, [map, markers, trigger]);
  return null;
}

/** 시트에 가려지지 않도록 화면 위쪽 1/3 지점으로 이동 */
function usePanAbove() {
  const map = useMap();
  return useCallback(
    (p: { lat: number; lng: number }, minZoom = 15) => {
      if (!map) return;
      if ((map.getZoom() ?? 0) < minZoom) map.setZoom(minZoom);
      map.panTo(p);
      const h = map.getDiv().clientHeight;
      setTimeout(() => map.panBy(0, Math.round(h * 0.18)), 60);
    },
    [map]
  );
}

function MyLocationButton() {
  const map = useMap();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label="내 위치"
      className="glass press flex h-12 w-12 items-center justify-center rounded-full text-primary shadow-float ring-1 ring-black/5"
      onClick={() => {
        setBusy(true);
        navigator.geolocation?.getCurrentPosition(
          (pos) => {
            map?.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            map?.setZoom(16);
            setBusy(false);
          },
          () => setBusy(false),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }}
    >
      <LocateFixed weight={busy ? "fill" : "bold"} className={busy ? "h-5 w-5 animate-pulse" : "h-5 w-5"} />
    </button>
  );
}

/** 줌 임계값을 넘을 때만 리렌더 (줌 중 매 프레임 마커 전체 렌더 방지) */
function useZoomedOut(threshold = 13) {
  const map = useMap();
  const [out, setOut] = useState(true);
  useEffect(() => {
    if (!map) return;
    const update = () => setOut((map.getZoom() ?? 12) < threshold);
    update();
    const l = map.addListener("zoom_changed", update);
    return () => l.remove();
  }, [map, threshold]);
  return out;
}

export type MapExtensions = {
  overlay?: React.ReactNode;
  topRight?: React.ReactNode;
  markerSheetChildren?: (marker: Marker) => React.ReactNode;
  markerSheetActions?: (marker: Marker) => React.ReactNode;
  floating?: React.ReactNode;
};

export function TripMap({ extensions, addPreset, onAddPresetConsumed }: { extensions?: MapExtensions; addPreset?: AddPlacePreset | null; onAddPresetConsumed?: () => void }) {
  const { trip, markers, dateFilter, focusMarkerId, setFocusMarkerId } = useTrip();
  const { data: items } = useScheduleItems(trip.id);
  const map = useMap();
  const panAbove = usePanAbove();
  const zoomedOut = useZoomedOut();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [preset, setPreset] = useState<AddPlacePreset | null>(null);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<{ places: FoundPlace[]; label: string; origin: { lat: number; lng: number } | null } | null>(null);
  const [activeResult, setActiveResult] = useState(0);
  const [directions, setDirections] = useState<DirectionsTarget | null>(null);

  const days = useMemo(() => tripDays(trip.start_date, trip.end_date), [trip.start_date, trip.end_date]);
  const dayIndex = dateFilter ? days.indexOf(dateFilter) : -1;
  const stops = useMemo(() => (dayIndex >= 0 && dateFilter ? dayStops(items, markers, dateFilter) : []), [items, markers, dateFilter, dayIndex]);
  const stopOrder = useMemo(() => new globalThis.Map(stops.map((s) => [s.marker.id, s.order])), [stops]);

  const visible = useMemo(() => {
    if (!dateFilter) return markers;
    if (dateFilter === "none") return markers.filter((m) => !m.date_tag);
    return markers.filter((m) => m.date_tag === dateFilter || stopOrder.has(m.id));
  }, [markers, dateFilter, stopOrder]);

  useEffect(() => {
    if (focusMarkerId) {
      setSelectedId(focusMarkerId);
      setFocusMarkerId(null);
    }
  }, [focusMarkerId, setFocusMarkerId]);

  useEffect(() => {
    if (addPreset) {
      setPreset(addPreset);
      setAdding(true);
      onAddPresetConsumed?.();
    }
  }, [addPreset, onAddPresetConsumed]);

  const selected = markers.find((m) => m.id === selectedId) ?? null;
  useEffect(() => {
    if (selected) panAbove({ lat: selected.lat, lng: selected.lng });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePlace = results?.places[activeResult] ?? null;
  useEffect(() => {
    if (activePlace) panAbove({ lat: activePlace.lat, lng: activePlace.lng }, 14);
  }, [activePlace?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const center = trip.dest_lat != null && trip.dest_lng != null ? { lat: trip.dest_lat, lng: trip.dest_lng } : DEFAULT_CENTER;
  const compact = zoomedOut && visible.length > 6;
  const inDirections = Boolean(directions);

  // 지도 화면에서는 문서 스크롤을 막는다 (키보드·시트로 화면이 밀려 지도가 어긋나는 문제)
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.lockScroll = "true";
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      delete html.dataset.lockScroll;
      html.style.overflow = prev;
    };
  }, []);

  const centerNow = () => {
    const c = map?.getCenter();
    return c ? { lat: c.lat(), lng: c.lng() } : null;
  };

  const savePlace = (p: FoundPlace) => {
    const existing = markers.find((m) => m.place_id === p.id);
    if (existing) {
      setResults(null);
      setSelectedId(existing.id);
      return;
    }
    setPreset({ name: p.name, address: p.address, lat: p.lat, lng: p.lng, placeId: p.id, category: guessCategory(p.types) });
    setAdding(true);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#e9ecf2]" data-map-root>
      <Map
        reuseMaps
        mapId={GOOGLE_MAPS_MAP_ID}
        defaultCenter={center}
        defaultZoom={12}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        className="h-full w-full"
        onClick={() => {
          setSelectedId(null);
        }}
      >
        {!inDirections &&
          visible.map((m) => (
            <AdvancedMarker
              key={m.id}
              position={{ lat: m.lat, lng: m.lng }}
              title={m.name}
              zIndex={m.id === selectedId ? 1000 : stopOrder.has(m.id) ? 500 : undefined}
              onClick={() => setSelectedId(m.id)}
            >
              <MarkerPin
                category={m.category}
                selected={m.id === selectedId}
                label={m.name}
                order={stopOrder.get(m.id) ?? null}
                compact={compact}
                dimmed={Boolean(results)}
              />
            </AdvancedMarker>
          ))}
        {!inDirections &&
          results?.places.map((p, i) => (
            <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lng }} zIndex={i === activeResult ? 2000 : 1500} onClick={() => setActiveResult(i)}>
              <ResultPin selected={i === activeResult} label={p.name} index={results.places.length > 1 ? i : undefined} />
            </AdvancedMarker>
          ))}
        {!inDirections && stops.length > 1 && <DayRouteLayer stops={stops} color={dayColor(dayIndex)} />}
        {directions && <DirectionsPanel target={directions} onClose={() => setDirections(null)} />}
        {extensions?.overlay}
      </Map>
      <FitToMarkers markers={visible} trigger={`${trip.id}:${dateFilter ?? "all"}`} />

      <AnimatePresence>
        {!inDirections && (
          <motion.div
            key="top"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 top-0 z-10 px-3 pt-safe"
          >
            <div className="pointer-events-auto mt-2 flex items-center gap-2">
              <Link
                href="/trips"
                aria-label="여행 목록"
                className="glass press flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl shadow-float ring-1 ring-black/5"
              >
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <button
                type="button"
                onClick={() => setSearching(true)}
                className="glass press flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-4 text-left shadow-float ring-1 ring-black/5"
              >
                <Search weight="bold" className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink-muted">장소·맛집 검색</span>
                  <span className="block truncate text-[11px] font-medium text-ink-subtle">
                    {trip.name} · 저장 {visible.length}곳
                  </span>
                </span>
              </button>
              {extensions?.topRight}
            </div>
            <div className="pointer-events-auto mt-2.5">
              <DateFilter />
            </div>
            <AnimatePresence>
              {stops.length > 1 && !results && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="pointer-events-auto mt-0.5 flex">
                  <Link
                    href={`/trips/${trip.id}/story?date=${dateFilter}`}
                    className="press flex h-10 items-center gap-2 rounded-full bg-night px-1.5 pr-4 text-[13px] font-bold text-white shadow-float"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: dayColor(dayIndex) }}>
                      <Play className="h-3.5 w-3.5 text-night" />
                    </span>
                    Day {dayIndex + 1} 루트 재생
                    <span className="font-semibold text-white/50">{stops.length}곳</span>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {!inDirections && !results && (
        <div className="absolute bottom-nav-offset right-3 z-10 flex flex-col items-end gap-2.5">
          {extensions?.floating}
          <MyLocationButton />
          <button
            type="button"
            aria-label="장소 추가"
            className="press flex h-14 w-14 items-center justify-center rounded-[20px] bg-brand text-white shadow-[0_12px_28px_-10px_rgba(59,130,246,0.85)]"
            onClick={() => {
              setPreset(null);
              setAdding(true);
            }}
          >
            <Plus className="h-7 w-7" />
          </button>
        </div>
      )}

      <AnimatePresence>
        {results && !inDirections && (
          <PlaceResults
            key="results"
            origin={results.origin}
            places={results.places}
            label={results.label}
            active={activeResult}
            onActive={setActiveResult}
            onClose={() => setResults(null)}
            onSave={savePlace}
            onDirections={(p) => setDirections({ name: p.name, lat: p.lat, lng: p.lng, placeId: p.id })}
          />
        )}
      </AnimatePresence>

      <PlaceSearch
        open={searching}
        onClose={() => setSearching(false)}
        onPick={(p) => {
          setSelectedId(null);
          setActiveResult(0);
          setResults({ places: [p], label: p.name, origin: centerNow() });
        }}
        onResults={(places, label) => {
          setSelectedId(null);
          setActiveResult(0);
          setResults({ places, label, origin: centerNow() });
          if (places.length > 1 && map) {
            const b = new google.maps.LatLngBounds();
            places.forEach((p) => b.extend(p));
            map.fitBounds(b, { top: 150, bottom: 260, left: 40, right: 40 });
          }
        }}
        onPickMarker={(id) => {
          setResults(null);
          setSelectedId(id);
        }}
      />

      <AddPlaceSheet
        open={adding}
        onOpenChange={setAdding}
        preset={preset}
        onCreated={(m) => {
          setResults(null);
          setSelectedId(m.id);
        }}
      />
      <MarkerSheet
        marker={inDirections ? null : selected}
        onClose={() => setSelectedId(null)}
        onDirections={(m) => {
          setSelectedId(null);
          setDirections({ name: m.name, lat: m.lat, lng: m.lng, placeId: m.place_id });
        }}
        actions={selected ? extensions?.markerSheetActions?.(selected) : null}
      >
        {selected ? extensions?.markerSheetChildren?.(selected) : null}
      </MarkerSheet>
    </div>
  );
}

export function MapsProvider({ children }: { children: React.ReactNode }) {
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="ko" region="KR" libraries={["places", "marker", "geometry"]}>
      {children}
    </APIProvider>
  );
}

export const hasMapsKey = Boolean(GOOGLE_MAPS_API_KEY);
