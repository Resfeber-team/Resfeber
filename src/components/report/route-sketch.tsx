"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import type { Marker } from "@/types/db";
const DAY_COLORS = ["#A5B4FC", "#F59E0B", "#34D399", "#F472B6", "#60A5FA", "#FBBF24", "#C084FC"];
/** 일자별 방문 경로를 SVG로 그린 간단한 지도 */
export function RouteSketch({ days, width = 320, height = 200 }: {
    days: {
        date: string;
        markers: Marker[];
    }[];
    width?: number;
    height?: number;
}) {
    const translateUI = useTranslation();
    const all = days.flatMap((d) => d.markers);
    if (all.length === 0)
        return null;
    const lats = all.map((m) => m.lat);
    const lngs = all.map((m) => m.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const pad = 18;
    const spanLat = Math.max(maxLat - minLat, 0.002);
    const spanLng = Math.max(maxLng - minLng, 0.002);
    const scale = Math.min((width - pad * 2) / spanLng, (height - pad * 2) / spanLat);
    const offX = (width - spanLng * scale) / 2;
    const offY = (height - spanLat * scale) / 2;
    const project = (m: Marker) => [offX + (m.lng - minLng) * scale, height - (offY + (m.lat - minLat) * scale)] as const;
    return (<svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" aria-hidden="true">
      {translateUI(days.map((d, i) => {
            const pts = d.markers.map(project);
            const color = DAY_COLORS[i % DAY_COLORS.length];
            return (<g key={d.date}>
            {translateUI(pts.length > 1 && (<polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 6"/>))}
            {translateUI(pts.map(([x, y], j) => (<circle key={j} cx={x} cy={y} r={5} fill={color} stroke="#fff" strokeWidth={2}/>)))}
          </g>);
        }))}
    </svg>);
}
export { DAY_COLORS };
