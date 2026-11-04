"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdvancedMarker, APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { LocateFixed, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTrip } from "@/components/trip/trip-provider";
import { AddPlaceSheet, type AddPlacePreset } from "@/components/map/add-place-sheet";
import { DateFilter } from "@/components/map/date-filter";
import { MarkerPin } from "@/components/map/marker-pin";
import { MarkerSheet } from "@/components/map/marker-sheet";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID } from "@/lib/env";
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
    map.fitBounds(bounds, { top: 140, bottom: 120, left: 40, right: 40 });
  }, [map, markers, trigger]);
  return null;
}

function FocusMarker({ marker }: { marker: Marker | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !marker) return;
    map.panTo({ lat: marker.lat, lng: marker.lng });
    if ((map.getZoom() ?? 0) < 15) map.setZoom(15);
  }, [map, marker]);
  return null;
}

function MyLocationButton() {
  const map = useMap();
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="내 위치"
      className="rounded-full bg-white shadow-lg"
      onClick={() =>
        navigator.geolocation?.getCurrentPosition((pos) => {
          map?.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          map?.setZoom(15);
        })
      }
    >
      <LocateFixed className="!size-5 text-secondary" />
    </Button>
  );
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [preset, setPreset] = useState<AddPlacePreset | null>(null);

  const visible = useMemo(() => {
    if (!dateFilter) return markers;
    if (dateFilter === "none") return markers.filter((m) => !m.date_tag);
    return markers.filter((m) => m.date_tag === dateFilter);
  }, [markers, dateFilter]);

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
  const center = trip.dest_lat != null && trip.dest_lng != null ? { lat: trip.dest_lat, lng: trip.dest_lng } : DEFAULT_CENTER;

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <Map
        mapId={GOOGLE_MAPS_MAP_ID}
        defaultCenter={center}
        defaultZoom={12}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        className="h-full w-full"
        onClick={() => setSelectedId(null)}
      >
        {visible.map((m) => (
          <AdvancedMarker
            key={m.id}
            position={{ lat: m.lat, lng: m.lng }}
            title={m.name}
            zIndex={m.id === selectedId ? 1000 : undefined}
            onClick={() => setSelectedId(m.id)}
          >
            <MarkerPin category={m.category} selected={m.id === selectedId} label={m.name} />
          </AdvancedMarker>
        ))}
        {extensions?.overlay}
      </Map>
      <FitToMarkers markers={visible} trigger={`${trip.id}:${dateFilter ?? "all"}`} />
      <FocusMarker marker={selected} />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-4 pt-safe">
        <div className="pointer-events-auto mt-3 flex items-center gap-2 rounded-2xl bg-white/95 px-4 py-3 shadow-md backdrop-blur">
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold">{trip.name}</p>
            <p className="truncate text-xs text-ink-muted">
              {trip.destination ?? "여행지 미정"} · 장소 {visible.length}곳
            </p>
          </div>
          {extensions?.topRight}
        </div>
        <div className="pointer-events-auto mt-2">
          <DateFilter />
        </div>
      </div>

      <div className="absolute bottom-24 right-4 z-10 flex flex-col items-end gap-3 pb-safe">
        {extensions?.floating}
        <MyLocationButton />
        <Button
          size="icon"
          variant="secondary"
          aria-label="장소 추가"
          className="h-14 w-14 rounded-full shadow-xl"
          onClick={() => {
            setPreset(null);
            setAdding(true);
          }}
        >
          <Plus className="!size-7" />
        </Button>
      </div>

      <AddPlaceSheet open={adding} onOpenChange={setAdding} preset={preset} onCreated={(m) => setSelectedId(m.id)} />
      <MarkerSheet marker={selected} onClose={() => setSelectedId(null)} actions={selected ? extensions?.markerSheetActions?.(selected) : null}>
        {selected ? extensions?.markerSheetChildren?.(selected) : null}
      </MarkerSheet>
    </div>
  );
}

export function MapsProvider({ children }: { children: React.ReactNode }) {
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="ko" region="KR" libraries={["places", "marker"]}>
      {children}
    </APIProvider>
  );
}

export function MissingMapsKey() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-2 px-8 text-center">
      <p className="font-bold">Google Maps API 키가 필요해요</p>
      <p className="text-sm text-ink-muted">
        <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> 환경 변수를 설정하면 지도가 표시돼요.
      </p>
    </div>
  );
}

export const hasMapsKey = Boolean(GOOGLE_MAPS_API_KEY);
