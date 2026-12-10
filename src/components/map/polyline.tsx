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
    if (!flowing) return;
    let frame = 0;
    let offset = 0;
    const tick = () => {
      offset = (offset + 0.6) % (weight * 3);
      const line = ref.current;
      const icons = line?.get("icons") as google.maps.IconSequence[] | undefined;
      if (line && icons?.length) {
        icons[0].offset = `${offset}px`;
        line.set("icons", icons);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [flowing, weight]);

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
