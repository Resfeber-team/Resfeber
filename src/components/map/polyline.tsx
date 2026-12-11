"use client";

import { useEffect, useRef } from "react";
import { useMap } from "@vis.gl/react-google-maps";
import type { LatLng } from "@/lib/geo";

type PolylineProps = {
  path: LatLng[];
  color: string;
  weight?: number;
  opacity?: number;
  zIndex?: number;
  dashed?: boolean;
  /** 흐르는 점선 애니메이션 */
  flowing?: boolean;
  geodesic?: boolean;
  /** 진행 방향 화살표 */
  arrows?: boolean;
};

type Ticker = { add: (line: google.maps.Polyline, weight: number) => () => void };
const tickers = new WeakMap<google.maps.Map, Ticker>();

/**
 * 흐르는 선을 지도마다 하나의 루프로 움직인다.
 * 줌·드래그 중에는 멈춘다: 매 프레임 선을 바꾸면 지도가 선 레이어를 새 배율로 다시 그리지 못하고
 * 확대 중이던 흐릿한 이미지가 그대로 남는 경우가 있다.
 */
function flowTicker(map: google.maps.Map): Ticker {
  const hit = tickers.get(map);
  if (hit) return hit;
  const lines = new Map<google.maps.Polyline, { weight: number; offset: number }>();
  let moving = false;
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // 30fps 면 충분하다
    if (moving || now - last < 33) return;
    const step = last ? Math.min(now - last, 100) * 0.036 : 0;
    last = now;
    lines.forEach((st, line) => {
      st.offset = (st.offset + step) % (st.weight * 3);
      const icons = line.get("icons") as google.maps.IconSequence[] | undefined;
      if (icons?.length) {
        icons[0].offset = `${st.offset}px`;
        line.set("icons", icons);
      }
    });
  };
  const stop = () => {
    moving = true;
  };
  for (const ev of ["zoom_changed", "dragstart", "tilt_changed", "heading_changed"]) map.addListener(ev, stop);
  map.addListener("idle", () => {
    moving = false;
    last = 0;
  });
  const ticker: Ticker = {
    add(line, weight) {
      lines.set(line, { weight, offset: 0 });
      if (!frame) frame = requestAnimationFrame(tick);
      return () => {
        lines.delete(line);
        if (!lines.size) {
          cancelAnimationFrame(frame);
          frame = 0;
          last = 0;
        }
      };
    },
  };
  tickers.set(map, ticker);
  return ticker;
}

/** google.maps.Polyline 래퍼 */
export function MapPolyline({ path, color, weight = 5, opacity = 1, zIndex = 1, dashed, flowing, geodesic, arrows }: PolylineProps) {
  const map = useMap();
  const ref = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;
    const line = new google.maps.Polyline({ map, clickable: false });
    ref.current = line;
    return () => {
      line.setMap(null);
      ref.current = null;
    };
  }, [map]);

  useEffect(() => {
    const line = ref.current;
    if (!line) return;
    const dash = dashed || flowing;
    line.setOptions({
      path,
      geodesic,
      zIndex,
      strokeColor: color,
      strokeOpacity: dash ? 0 : opacity,
      strokeWeight: weight,
      icons: [
        ...(dash
          ? [
              {
                icon: { path: "M 0,-1 0,1", strokeOpacity: opacity, strokeColor: color, strokeWeight: weight, scale: 1 },
                offset: "0",
                repeat: `${weight * 3}px`,
              },
            ]
          : []),
        ...(arrows
          ? [
              {
                icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.6, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 1.5, strokeOpacity: 1 },
                offset: "48px",
                repeat: "120px",
              },
            ]
          : []),
      ],
    });
  }, [path, color, weight, opacity, zIndex, dashed, flowing, geodesic, arrows, map]);

  useEffect(() => {
    const line = ref.current;
    if (!flowing || !map || !line) return;
    return flowTicker(map).add(line, weight);
  }, [flowing, weight, map]);

  // 지도를 움직이는 동안 선 레이어가 확대된 채 굳지 않도록, 멈춘 뒤 한 번 다시 그린다
  useEffect(() => {
    if (!map) return;
    const l = map.addListener("idle", () => {
      const line = ref.current;
      if (line) line.setPath(line.getPath());
    });
    return () => l.remove();
  }, [map]);

  return null;
}

/** 여러 겹으로 그려 빛나는 듯한 경로 */
export function GlowPolyline({ path, color, intensity = 1, zIndex = 10, core = "#ffffff" }: { path: LatLng[]; color: string; intensity?: number; zIndex?: number; core?: string }) {
  return (
    <>
      <MapPolyline path={path} color={color} weight={16} opacity={0.1 * intensity} zIndex={zIndex} />
      <MapPolyline path={path} color={color} weight={9} opacity={0.22 * intensity} zIndex={zIndex + 1} />
      <MapPolyline path={path} color={color} weight={4.5} opacity={0.9} zIndex={zIndex + 2} />
      <MapPolyline path={path} color={core} weight={1.4} opacity={0.75 * intensity} zIndex={zIndex + 3} />
    </>
  );
}
