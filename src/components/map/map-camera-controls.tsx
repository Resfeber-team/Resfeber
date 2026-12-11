"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useMap } from "@vis.gl/react-google-maps";
import { Move, Navigation } from "@/components/icons";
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

const BTN = "solid-panel lg:glass-panel press flex h-10 w-10 items-center justify-center rounded-xl";
const clampTilt = (t: number) => Math.max(0, Math.min(MAX_TILT, t));

/** 각도 조절 모드: 켜져 있는 동안 지도를 드래그하면 좌우로 회전, 위아래로 기울어진다. */
function AngleOverlay({ map, cancel, onExit }: { map: google.maps.Map; cancel: () => void; onExit: () => void }) {
  const translateUI = useTranslation();
  const drag = useRef<{ x: number; y: number; tilt: number; heading: number } | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);
  // 지도 컨테이너에 직접 붙여 z-10인 버튼·검색창 아래에 깔리게 한다.
  // (버튼 묶음 안에 두면 버튼 위를 덮어 끄기 버튼까지 회전으로 처리됐다)
  const root = map.getDiv().closest("[data-map-root]");
  if (!root) return null;
  return createPortal(<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} className="absolute inset-0 z-[5] cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        cancel();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0 };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        map.moveCamera({ heading: d.heading + (e.clientX - d.x) * 0.35, tilt: clampTilt(d.tilt - (e.clientY - d.y) * 0.3) });
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}>
      <span className="pointer-events-none absolute left-1/2 top-[132px] -translate-x-1/2 rounded-full bg-night/80 px-3.5 py-1.5 text-xs font-semibold text-white shadow-float">{translateUI("드래그해서 회전 · 기울이기")}</span>
    </motion.div>, root);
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
  const [angleMode, setAngleMode] = useState(false);
  // 2D로 돌아가면 각도 조절 모드도 끈다
  useEffect(() => { if (!is3D) setAngleMode(false); }, [is3D]);
  const exitAngle = useCallback(() => setAngleMode(false), []);
  const h = ((heading % 360) + 360) % 360;
  const rotated = h > 1 && h < 359;

  const stop = () => { anim.current?.(); anim.current = null; };
  const run = (to: Camera) => {
    if (!map) return;
    stop();
    anim.current = animateCamera(map, to);
  };
  useEffect(() => stop, []);

  return (<div className="flex flex-col items-end gap-1.5">
      <button type="button" aria-label={translateUI(is3D ? "2D 지도로 보기" : "3D 지도로 보기")} aria-pressed={is3D} className={`${BTN} text-[12.5px] font-extrabold ${is3D ? "text-brand" : "text-ink"}`} onClick={() => {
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
      <AnimatePresence initial={false}>
        {(rotated || is3D) && (<motion.button key="compass" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} aria-label={translateUI("북쪽으로 정렬")} className={`${BTN} text-primary`} onClick={() => run({ heading: 0, tilt: 0 })}>
            <span className="block" style={{ transform: `rotate(${-heading - 45}deg)` }}>
              <Navigation weight="fill" className="h-[18px] w-[18px] text-red-500"/>
            </span>
          </motion.button>)}
        {is3D && map && (<motion.button key="angle" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} aria-pressed={angleMode} aria-label={translateUI(angleMode ? "각도 조절 끄기" : "각도 조절 켜기")} title={translateUI("드래그해서 회전 · 기울이기")} onClick={() => setAngleMode((v) => !v)} className={`${BTN} ${angleMode ? "!bg-brand text-white ring-brand/40" : "text-primary"}`}>
            <Move className="h-[18px] w-[18px]"/>
          </motion.button>)}
      </AnimatePresence>
      <AnimatePresence>{is3D && angleMode && map && <AngleOverlay key="angle-overlay" map={map} cancel={stop} onExit={exitAngle}/>}</AnimatePresence>
    </div>);
}
