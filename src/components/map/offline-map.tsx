"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { layers, namedFlavor } from "@protomaps/basemaps";
import { FileSource, PMTiles, Protocol } from "pmtiles";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "@/components/i18n/language-provider";
import { useTrip } from "@/components/trip/trip-provider";
import { CATEGORY_META } from "@/lib/constants";
import { OFFLINE_MAX_ZOOM, type OfflineRegion } from "@/lib/offline-map";
import type { Marker } from "@/types/db";

let protocol: Protocol | null = null;
function pmtilesProtocol() {
  if (!protocol) {
    protocol = new Protocol();
    maplibregl.addProtocol("pmtiles", protocol.tile);
  }
  return protocol;
}

/** 미리 받아 둔 지역 지도(PMTiles) 위에 여행 장소를 그린다 — 네트워크 없이 동작 */
export default function OfflineMap({ region, file }: { region: OfflineRegion; file: File }) {
  const t = useTranslation();
  const { trip, markers, dateFilter } = useTrip();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [selected, setSelected] = useState<Marker | null>(null);
  const visible = useMemo(
    () => (!dateFilter ? markers : dateFilter === "none" ? markers.filter((m) => !m.date_tag) : markers.filter((m) => m.date_tag === dateFilter)),
    [markers, dateFilter],
  );

  useEffect(() => {
    if (!box.current) return;
    const archive = new PMTiles(new FileSource(file));
    pmtilesProtocol().add(archive);
    const [w, s, e, n] = region.bbox;
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const map = new maplibregl.Map({
      container: box.current,
      style: {
        version: 8,
        glyphs: `${origin}/map-assets/fonts/{fontstack}/{range}.pbf`,
        sprite: `${origin}/map-assets/sprites/light`,
        sources: {
          protomaps: { type: "vector", url: `pmtiles://${file.name}`, attribution: "© OpenStreetMap · Protomaps" },
        },
        layers: layers("protomaps", namedFlavor("light"), { lang: "ko" }),
      },
      // 한글·한자·가나는 기기 글꼴로 그려 글꼴 파일 없이도 라벨이 보이게
      localIdeographFontFamily: "'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans JP', sans-serif",
      center: trip.dest_lat != null && trip.dest_lng != null ? [trip.dest_lng, trip.dest_lat] : [(w + e) / 2, (s + n) / 2],
      zoom: 12,
      maxZoom: OFFLINE_MAX_ZOOM + 3,
      maxBounds: [
        [w - 0.05, s - 0.05],
        [e + 0.05, n + 0.05],
      ],
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [file, region, trip.dest_lat, trip.dest_lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pins = visible.map((m) => {
      const meta = CATEGORY_META[m.category];
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", m.name);
      el.className = "flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-base shadow-md";
      el.style.backgroundColor = meta.color;
      el.textContent = meta.emoji;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setSelected(m);
      });
      return new maplibregl.Marker({ element: el }).setLngLat([m.lng, m.lat]).addTo(map);
    });
    return () => pins.forEach((p) => p.remove());
  }, [visible]);

  return (
    <div className="fixed-screen map-root overflow-hidden bg-[#f4f4f1]" data-map-root>
      <div ref={box} className="h-full w-full" onClick={() => setSelected(null)} />
      <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] flex justify-center px-4">
        <span className="glass rounded-full px-4 py-2 text-xs font-semibold shadow-float ring-1 ring-black/5">
          {t("오프라인 지도")} · {t(region.name)}
        </span>
      </div>
      {selected && (
        <div className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+88px)] rounded-2xl bg-white p-4 shadow-float">
          <p className="text-xs font-semibold" style={{ color: CATEGORY_META[selected.category].color }}>
            {CATEGORY_META[selected.category].emoji} {t(CATEGORY_META[selected.category].label)}
          </p>
          <p className="mt-0.5 text-base font-bold">{selected.name}</p>
          {selected.address && <p className="mt-0.5 text-xs text-ink-muted">{selected.address}</p>}
          {selected.memo && <p className="mt-2 whitespace-pre-wrap text-sm">{selected.memo}</p>}
        </div>
      )}
    </div>
  );
}
