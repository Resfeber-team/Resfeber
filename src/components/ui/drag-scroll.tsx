"use client";

import { useEffect } from "react";

const THRESHOLD = 5;

/** 가로로 스크롤되는 가장 가까운 조상 */
function horizontalScroller(target: EventTarget | null): HTMLElement | null {
  let el = target instanceof Element ? (target as HTMLElement) : null;
  while (el && el !== document.body) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const overflowX = getComputedStyle(el).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return el;
    }
    el = el.parentElement;
  }
  return null;
}

/**
 * 마우스 환경에서 가로 스크롤 영역(칩 목록, 날짜 탭 등)을 드래그로 넘길 수 있게 한다.
 * 터치 기기는 기본 스크롤을 그대로 쓴다.
 */
export function DragScroll() {
  useEffect(() => {
    let drag: { el: HTMLElement; startX: number; startLeft: number; moved: boolean; snap: string } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const target = e.target as Element | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const el = horizontalScroller(target);
      if (!el) return;
      // 바텀시트가 가로 드래그를 시트 끌기로 가져가지 않도록
      el.setAttribute("data-vaul-no-drag", "");
      drag = { el, startX: e.clientX, startLeft: el.scrollLeft, moved: false, snap: el.style.scrollSnapType };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < THRESHOLD) return;
        drag.moved = true;
        drag.el.style.scrollSnapType = "none";
        drag.el.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }
      e.preventDefault();
      drag.el.scrollLeft = drag.startLeft - dx;
    };

    const end = () => {
      if (!drag) return;
      const { el, moved, snap } = drag;
      drag = null;
      if (!moved) return;
      el.style.cursor = "";
      document.body.style.userSelect = "";
      el.style.scrollSnapType = snap;
      // 드래그 직후 손을 뗀 곳의 버튼이 눌리지 않게
      const swallow = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
    };

    const onDragStart = (e: DragEvent) => {
      if (horizontalScroller(e.target)) e.preventDefault();
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: false });
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
    window.addEventListener("dragstart", onDragStart, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      window.removeEventListener("dragstart", onDragStart, true);
    };
  }, []);

  return null;
}
