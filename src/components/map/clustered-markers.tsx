"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdvancedMarker, useMap } from "@vis.gl/react-google-maps";
import { MarkerClusterer, SuperClusterAlgorithm } from "@googlemaps/markerclusterer";
import { useTranslation } from "@/components/i18n/language-provider";
import { MarkerPin } from "@/components/map/marker-pin";
import type { Marker } from "@/types/db";

/** 클러스터 배지: 개수가 들어간 둥근 원 (많을수록 크게) */
function clusterBadge(count: number) {
  const root = document.createElement("div");
  root.className = count < 10 ? "rf-cluster" : count < 50 ? "rf-cluster rf-cluster--md" : "rf-cluster rf-cluster--lg";
  root.textContent = count > 99 ? "99+" : String(count);
  return root;
}

type Pin = google.maps.marker.AdvancedMarkerElement;
type Register = (id: string, pin: Pin | null) => void;
const SavedPin = memo(function SavedPin({ marker, selected, order, tint, compact, dimmed, register, onSelect }: {
  marker: Marker; selected: boolean; order: number | null; tint?: string; compact: boolean; dimmed: boolean;
  register?: Register; onSelect: (id: string) => void;
}) {
  const t = useTranslation();
  const ref = useCallback((pin: Pin | null) => register?.(marker.id, pin), [register, marker.id]);
  return <AdvancedMarker ref={ref} position={{ lat: marker.lat, lng: marker.lng }} title={marker.name}
    zIndex={selected ? 1000 : order !== null ? 600 - order : undefined} onClick={() => onSelect(marker.id)}>
    <MarkerPin category={marker.category} selected={selected} label={t(marker.name)} order={order} tint={tint} compact={compact} dimmed={dimmed}/>
  </AdvancedMarker>;
});

export function ClusteredMarkers({ markers, selectedId, stopOrder, orderColor, onSelect, compact, expanded, dimmed, clusterStops = false }: {
  markers: Marker[]; selectedId: string | null; stopOrder: Map<string, number>;
  /** 일정 순번 핀 색 */
  orderColor?: string;
  /** 있으면 이 장소들만 이름을 펼치고 나머지는 번호만 보여 준다 */
  expanded?: Set<string> | null;
  onSelect: (id: string) => void; compact: boolean; dimmed: boolean;
  /** 멀리서 볼 때는 일정 순서 핀도 클러스터로 묶어 겹치지 않게 한다 */
  clusterStops?: boolean;
}) {
  const map = useMap();
  const t = useTranslation();
  const pins = useRef(new Map<string, Pin>());
  const clusterer = useRef<MarkerClusterer | null>(null);
  const managed = useRef(new Set<Pin>());
  const [revision, setRevision] = useState(0);
  const frame = useRef<number | null>(null);
  const register = useCallback<Register>((id, pin) => {
    if (pins.current.get(id) === pin || (!pin && !pins.current.has(id))) return;
    if (pin) pins.current.set(id, pin); else pins.current.delete(id);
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
      algorithm: new SuperClusterAlgorithm({ radius: 90, maxZoom: 17 }),
      renderer: { render({ count, position }) {
        const badge = clusterBadge(count);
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
  const rendered = useMemo(() => markers.map(marker => ({ marker, excluded: marker.id === selectedId || (!clusterStops && stopOrder.has(marker.id)) })), [markers, selectedId, stopOrder, clusterStops]);
  return <>{rendered.map(({ marker, excluded }) => <SavedPin
    // 관리 대상이 바뀌면 인스턴스를 분리해 이전 클러스터의 정리가 선택 마커를 숨기지 않게 한다.
    key={`${marker.id}:${excluded ? "visible" : "cluster"}:${marker.lat}:${marker.lng}`}
    marker={marker} selected={marker.id === selectedId} order={stopOrder.get(marker.id) ?? null} tint={orderColor}
    compact={expanded ? !expanded.has(marker.id) : compact} dimmed={dimmed} register={excluded ? undefined : register} onSelect={onSelect}
  />)}</>;
}
