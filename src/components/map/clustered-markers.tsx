"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { MarkerClusterer, SuperClusterAlgorithm } from "@googlemaps/markerclusterer";
import { useTranslation } from "@/components/i18n/language-provider";
import { MarkerPin } from "@/components/map/marker-pin";
import { CATEGORY_META } from "@/lib/constants";
import type { Marker, MarkerCategory } from "@/types/db";

/** 클러스터 배지: 안에 든 장소 종류 비율을 색 링으로 보여 주고 가운데에 개수를 쓴다. */
function clusterBadge(count: number, categories: MarkerCategory[]) {
  const size = Math.round(40 + Math.min(16, Math.log2(Math.max(count, 2)) * 4));
  const tally = new Map<MarkerCategory, number>();
  categories.forEach((c) => tally.set(c, (tally.get(c) ?? 0) + 1));
  const total = categories.length || 1;
  let acc = 0;
  const stops = categories.length
    ? Array.from(tally).sort((a, b) => b[1] - a[1]).map(([c, n]) => {
        const from = (acc / total) * 360;
        acc += n;
        const color = CATEGORY_META[c]?.color ?? "#6366F1";
        return `${color} ${from}deg ${(acc / total) * 360}deg`;
      }).join(",")
    : "#6366F1 0deg 360deg";
  const root = document.createElement("div");
  root.className = "rf-cluster";
  root.style.cssText = `--s:${size}px;--ring:conic-gradient(${stops})`;
  const core = document.createElement("span");
  core.className = "rf-cluster-core";
  core.textContent = count > 99 ? "99+" : String(count);
  root.appendChild(core);
  return root;
}

type Pin = google.maps.marker.AdvancedMarkerElement;
type Register = (id: string, pin: Pin | null) => void;
const SavedPin = memo(function SavedPin({ marker, selected, order, compact, dimmed, register, onSelect }: {
  marker: Marker; selected: boolean; order: number | null; compact: boolean; dimmed: boolean;
  register?: Register; onSelect: (id: string) => void;
}) {
  const t = useTranslation();
  const ref = useCallback((pin: Pin | null) => register?.(marker.id, pin), [register, marker.id]);
  return <AdvancedMarker ref={ref} position={{ lat: marker.lat, lng: marker.lng }} title={marker.name}
    zIndex={selected ? 1000 : order !== null ? 500 : undefined} onClick={() => onSelect(marker.id)}>
    <MarkerPin category={marker.category} selected={selected} label={t(marker.name)} order={order} compact={compact} dimmed={dimmed}/>
  </AdvancedMarker>;
});

export function ClusteredMarkers({ markers, selectedId, stopOrder, onSelect, compact, dimmed }: {
  markers: Marker[]; selectedId: string | null; stopOrder: Map<string, number>;
  onSelect: (id: string) => void; compact: boolean; dimmed: boolean;
}) {
  const map = useMap();
  const t = useTranslation();
  const pins = useRef(new Map<string, Pin>());
  const pinCategory = useRef(new WeakMap<Pin, MarkerCategory>());
  const categoryById = useRef(new Map<string, MarkerCategory>());
  categoryById.current = new Map(markers.map((m) => [m.id, m.category]));
  const clusterer = useRef<MarkerClusterer | null>(null);
  const managed = useRef(new Set<Pin>());
  const [revision, setRevision] = useState(0);
  const frame = useRef<number | null>(null);
  const register = useCallback<Register>((id, pin) => {
    if (pins.current.get(id) === pin || (!pin && !pins.current.has(id))) return;
    if (pin) { pins.current.set(id, pin); const c = categoryById.current.get(id); if (c) pinCategory.current.set(pin, c); } else pins.current.delete(id);
    // 여러 마커의 마운트/해제를 한 프레임에 모은다.
    if (frame.current === null) frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setRevision(value => value + 1);
    });
  }, []);
  useEffect(() => {
    if (!map) return;
    const instance = new MarkerClusterer({
      map,
      algorithm: new SuperClusterAlgorithm({ radius: 70, maxZoom: 17 }),
      renderer: { render({ count, position, markers: members }) {
        const categories = members.map((m) => pinCategory.current.get(m as Pin)).filter((c): c is MarkerCategory => !!c);
        const badge = clusterBadge(count, categories);
        return new google.maps.marker.AdvancedMarkerElement({ position, content: badge, title: `${t("장소 모아보기")} · ${count}`, zIndex: 100 });
      } },
    });
    managed.current = new Set();
    clusterer.current = instance;
    return () => { instance.setMap(null); clusterer.current = null; };
  }, [map, t]);
  useEffect(() => {
    const instance = clusterer.current;
    if (!instance) return;
    const next = new Set(pins.current.values());
    const previous = managed.current;
    const removed = Array.from(previous).filter(pin => !next.has(pin));
    const added = Array.from(next).filter(pin => !previous.has(pin));
    instance.removeMarkers(removed, true);
    instance.addMarkers(added, true);
    managed.current = next;
    if (removed.length || added.length) instance.render();
  }, [revision, map, t]);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); frame.current = null; }, []);
  const rendered = useMemo(() => markers.map(marker => ({ marker, excluded: marker.id === selectedId || stopOrder.has(marker.id) })), [markers, selectedId, stopOrder]);
  return <>{rendered.map(({ marker, excluded }) => <SavedPin
    // 관리 대상이 바뀌면 인스턴스를 분리해 이전 클러스터의 정리가 선택 마커를 숨기지 않게 한다.
    key={`${marker.id}:${excluded ? "visible" : "cluster"}:${marker.lat}:${marker.lng}`}
    marker={marker} selected={marker.id === selectedId} order={stopOrder.get(marker.id) ?? null}
    compact={compact} dimmed={dimmed} register={excluded ? undefined : register} onSelect={onSelect}
  />)}</>;
}
