"use client";
import { useEffect, useRef, useState } from "react";
import { useMap } from "@vis.gl/react-google-maps";
import { Navigation } from "@/components/icons";
import { useTranslation } from "@/components/i18n/language-provider";

const TILT_3D = 60;
const MIN_ZOOM_3D = 17;

/** 지도의 tilt/heading 을 rAF 로 부드럽게 옮긴다 (moveCamera 는 즉시 이동만 지원). */
function animateCamera(map: google.maps.Map, to: { tilt?: number; heading?: number; zoom?: number }, duration = 450) {
  const from = { tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0, zoom: map.getZoom() ?? 12 };
  // 가까운 방향으로 회전
  let dh = ((to.heading ?? from.heading) - from.heading) % 360;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const target = { tilt: to.tilt ?? from.tilt, zoom: to.zoom ?? from.zoom };
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const e = 1 - Math.pow(1 - t, 3);
    map.moveCamera({
      tilt: from.tilt + (target.tilt - from.tilt) * e,
      heading: from.heading + dh * e,
      zoom: from.zoom + (target.zoom - from.zoom) * e,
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
    const update = () => setAngles({ tilt: map.getTilt() ?? 0, heading: map.getHeading() ?? 0 });
    update();
    const a = map.addListener("tilt_changed", update);
    const b = map.addListener("heading_changed", update);
    return () => { a.remove(); b.remove(); };
  }, [map]);
  return { map, ...angles };
}

const BTN = "glass press flex h-12 w-12 items-center justify-center rounded-full shadow-float ring-1 ring-black/5";

/** 3D 전환 + 회전 시 북쪽 정렬 나침반. 두 손가락 회전·기울기(데스크톱은 Shift+드래그)와 함께 동작한다. */
export function MapCameraControls() {
  const translateUI = useTranslation();
  const { map, tilt, heading } = useCameraAngles();
  const cancel = useRef<(() => void) | null>(null);
  const is3D = tilt > 1;
  const rotated = Math.abs(((heading % 360) + 360) % 360) > 1 && Math.abs(((heading % 360) + 360) % 360) < 359;

  const run = (to: { tilt?: number; heading?: number; zoom?: number }) => {
    if (!map) return;
    cancel.current?.();
    cancel.current = animateCamera(map, to);
  };
  useEffect(() => () => cancel.current?.(), []);

  return (<div className="flex flex-col items-end gap-2.5">
      {(rotated || is3D) && (<button type="button" aria-label={translateUI("북쪽으로 정렬")} className={`${BTN} text-primary`} onClick={() => run({ heading: 0, tilt: 0 })}>
          <span className="block transition-transform" style={{ transform: `rotate(${-heading - 45}deg)` }}>
            <Navigation weight="fill" className="h-5 w-5 text-red-500"/>
          </span>
        </button>)}
      <button type="button" aria-label={translateUI(is3D ? "2D 지도로 보기" : "3D 지도로 보기")} aria-pressed={is3D} className={`${BTN} text-[13px] font-extrabold ${is3D ? "text-brand" : "text-primary"}`} onClick={() => {
          if (!map) return;
          if (is3D) run({ tilt: 0 });
          else run({ tilt: TILT_3D, zoom: Math.max(map.getZoom() ?? 12, MIN_ZOOM_3D) });
        }}>
        {is3D ? "2D" : "3D"}
      </button>
    </div>);
}
