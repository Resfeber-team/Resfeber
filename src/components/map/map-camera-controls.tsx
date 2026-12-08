"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMap } from "@vis.gl/react-google-maps";
import { Move, Navigation, RotateCw } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";

const TILT_3D = 60;
const MAX_TILT = 67.5;
const MIN_ZOOM_3D = 17;
const FADE = { duration: 0.16, ease: [0.32, 0.72, 0, 1] } as const;

type LatLng = { lat: number; lng: number };
type Camera = { tilt?: number; heading?: number; zoom?: number; center?: LatLng };

/** 지도의 tilt/heading 을 rAF 로 부드럽게 옮긴다 (moveCamera 는 즉시 이동만 지원). */
function animateCamera(map: google.maps.Map, to: Camera, duration = to.center ? 900 : 380) {
  const c = map.getCenter();
  const from = { tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0, zoom: map.getZoom() ?? 12, center: c ? { lat: c.lat(), lng: c.lng() } : null };
  // 가까운 방향으로 회전
  let dh = ((to.heading ?? from.heading) - from.heading) % 360;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const target = { tilt: to.tilt ?? from.tilt, zoom: to.zoom ?? from.zoom, center: to.center ?? from.center };
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const e = 1 - Math.pow(1 - t, 3);
    // 이동은 먼저(앞쪽 60%) 끝내고 확대는 끝까지 이어가 멀미 없이 목적지로 내려앉게 한다
    const ec = 1 - Math.pow(1 - Math.min(1, t / 0.6), 3);
    map.moveCamera({
      tilt: from.tilt + (target.tilt - from.tilt) * e,
      heading: from.heading + dh * e,
      zoom: from.zoom + (target.zoom - from.zoom) * e,
      ...(from.center && target.center ? { center: { lat: from.center.lat + (target.center.lat - from.center.lat) * ec, lng: from.center.lng + (target.center.lng - from.center.lng) * ec } } : {}),
    });
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

function useCameraAngles() {
  const map = useMap();
  const [angles, setAngles] = useState({ tilt: 0, heading: 0 });
  useEffect(() => {
    if (!map) return;
    // 지도 ID 스타일에서 기울기·회전이 꺼져 있어도 제스처가 동작하도록 직접 켠다
    map.setOptions({ headingInteractionEnabled: true, tiltInteractionEnabled: true });
    const update = () => setAngles({ tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0 });
    update();
    const a = map.addListener("tilt_changed", update);
    const b = map.addListener("heading_changed", update);
    return () => { a.remove(); b.remove(); };
  }, [map]);
  return { map, ...angles };
}

const BTN = "glass press flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-float ring-1 ring-black/5";
const clampTilt = (t: number) => Math.max(0, Math.min(MAX_TILT, t));

/** 드래그로 회전(좌우)·기울기(상하)를 바꾸는 패드. 방향키로도 조작할 수 있다. */
function AnglePad({ map, cancel }: { map: google.maps.Map; cancel: () => void }) {
  const translateUI = useTranslation();
  const drag = useRef<{ x: number; y: number; tilt: number; heading: number } | null>(null);
  const [active, setActive] = useState(false);
  const nudge = (dh: number, dt: number) => {
    cancel();
    map.moveCamera({ heading: (map.getHeading() ?? 0) + dh, tilt: clampTilt((map.getTilt() ?? 0) + dt) });
  };
  return (<button type="button" aria-label={translateUI("드래그해서 지도 각도 조절")} title={translateUI("드래그해서 지도 각도 조절")} className={`${BTN} touch-none select-none ${active ? "text-brand ring-2 ring-brand/40" : "text-primary"}`}
      onPointerDown={(e) => {
        cancel();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0 };
        setActive(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        map.moveCamera({ heading: d.heading + (e.clientX - d.x) * 0.6, tilt: clampTilt(d.tilt - (e.clientY - d.y) * 0.4) });
      }}
      onPointerUp={() => { drag.current = null; setActive(false); }}
      onPointerCancel={() => { drag.current = null; setActive(false); }}
      onKeyDown={(e) => {
        const step: Record<string, [number, number]> = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] };
        const s = step[e.key];
        if (!s) return;
        e.preventDefault();
        nudge(...s);
      }}>
      <Move className="h-5 w-5"/>
    </button>);
}

/** 3D 전환 + 각도 패드·회전 버튼 + 북쪽 정렬 나침반. 두 손가락 회전·기울기(데스크톱은 Shift+드래그)와 함께 동작한다. */
export function MapCameraControls({ focusTarget }: {
  /** 3D로 들어갈 때 확대할 지점 (선택한 장소, 화면 중심에서 가까운 저장 장소 등). 없으면 현재 중심 */
  focusTarget?: () => LatLng | null;
}) {
  const translateUI = useTranslation();
  const { map, tilt, heading } = useCameraAngles();
  const anim = useRef<(() => void) | null>(null);
  const is3D = tilt > 1;
  const h = ((heading % 360) + 360) % 360;
  const rotated = h > 1 && h < 359;

  const stop = () => { anim.current?.(); anim.current = null; };
  const run = (to: Camera) => {
    if (!map) return;
    stop();
    anim.current = animateCamera(map, to);
  };
  useEffect(() => stop, []);

  return (<div className="flex flex-col items-end gap-2.5">
      <AnimatePresence initial={false}>
        {(rotated || is3D) && (<motion.button key="compass" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} aria-label={translateUI("북쪽으로 정렬")} className={`${BTN} text-primary`} onClick={() => run({ heading: 0, tilt: 0 })}>
            <span className="block" style={{ transform: `rotate(${-heading - 45}deg)` }}>
              <Navigation weight="fill" className="h-5 w-5 text-red-500"/>
            </span>
          </motion.button>)}
        {is3D && map && (<motion.div key="angle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} className="flex items-center gap-2">
            <button type="button" aria-label={translateUI("지도 왼쪽으로 회전")} className={`${BTN} text-primary`} onClick={() => run({ heading: (map.getHeading() ?? 0) - 45 })}>
              <RotateCw className="h-5 w-5 -scale-x-100"/>
            </button>
            <button type="button" aria-label={translateUI("지도 오른쪽으로 회전")} className={`${BTN} text-primary`} onClick={() => run({ heading: (map.getHeading() ?? 0) + 45 })}>
              <RotateCw className="h-5 w-5"/>
            </button>
            <AnglePad map={map} cancel={stop}/>
          </motion.div>)}
      </AnimatePresence>
      <button type="button" aria-label={translateUI(is3D ? "2D 지도로 보기" : "3D 지도로 보기")} aria-pressed={is3D} className={`${BTN} text-[13px] font-extrabold ${is3D ? "text-brand" : "text-primary"}`} onClick={() => {
          if (!map) return;
          if (is3D) run({ tilt: 0 });
          else {
            const zoom = map.getZoom() ?? 12;
            // 멀리서 보고 있을 땐 빈 바다·들판 위로 확대되지 않게 의미 있는 장소로 날아간다
            const center = zoom < 15 ? focusTarget?.() ?? undefined : undefined;
            run({ tilt: TILT_3D, zoom: Math.max(zoom, MIN_ZOOM_3D), center });
          }
        }}>
        {is3D ? "2D" : "3D"}
      </button>
    </div>);
}
